// Run with node --test tests/room.test.cjs. No packages or browser required.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const env = {window:{}};
for (const name of ['js/data.js','js/home-items.js','js/cozy-items.js','js/kairo-room.js']) vm.runInNewContext(read(name),env);
const room = env.window.WORD_HOUSE_KAIRO;
const items = env.window.WORD_HOUSE_DATA.furniture;
const catalog = Object.fromEntries(items.map(item => [item.id,item]));

test('Every collectible has distinct art, and offline assets exist', () => {
  const files = Array.from(read('sw.js').matchAll(/'\.\/([^']*)'/g), match => match[1]);
  for (const file of files) assert.ok(fs.existsSync(path.join(root,file)),file);
  for (const item of items) assert.ok(files.includes(item.sprite),item.id);
  for (const sheet of fs.readdirSync(path.join(root,'css')).filter(n=>n.endsWith('.css'))) {
    assert.ok(files.includes('css/'+sheet),sheet);
  }
  assert.equal(items.length,114);
  assert.equal(Object.keys(catalog).length,items.length);
  for (const file of fs.readdirSync(path.join(root,'assets/rooms'))) assert.ok(files.includes('assets/rooms/'+file));
  for (const name of ['js/home-items.js','js/cozy-items.js']) assert.ok(files.includes(name));
  assert.equal(new Set(items.map(item=>item.sprite)).size,items.length);
});

test('Placement stays in bounds, avoids window, clock, door, switch and desk, survives reload', () => {
  for (const width of [360,640,794,1024,1344]) {
    const height = width / room.ROOM_ASPECT;
    for (const id of ['main','living','study','attic']) {
      const desk = room.deskRenderBox(width,height,id);
      const obstacles = [[.105,.11,.305,.42],[.475,.13,.525,.23],[.788,.19,.914,.625],
        [.757,.37,.784,.433],[.21-desk.width/2/width,.78-.88*desk.height/height,
          .21+desk.width/2/width,.78+.12*desk.height/height]];
      if (id==='living') obstacles.push([.393,.264,.607,.638],[.084,.094,.325,.45]);
      if (id==='study') obstacles.push([.558,.08,.748,.621],[.02,.08,.099,.621]);
      if (id==='attic') obstacles.push([.02,.13,.105,.40],[.916,.13,.98,.40]);
      for (const item of items) {
        const box = room.itemRenderBox(item,width,height);
        const hw = box.width/width/2, h = box.height/height;
        for (const x of [0,.21,.5,.77,.83,1]) for (const y of [0,.23,.4,.74,.98]) {
          const pos = room.findLanding(item,x,y,[],catalog,width,height,id);
          assert.ok(pos,item.id);
          const {fx,fy} = room.resolvePlacedFreePos({...pos,room:id},item,[]);
          assert.ok(Math.hypot(fx-pos.fx,fy-pos.fy)<.0001,item.id);
          const t = fy-h*(item.isRug || item.placement==='wall' ? .5 : .88);
          assert.ok(fx>=hw && fx+hw<=1 && t>=0 && t+h<=1,item.id);
          if (!item.isRug) for (const [left,top,right,bottom] of obstacles) {
            if (pos.support==="desk" && left===obstacles[4][0]) continue;
            assert.ok(fx+hw<=left || fx-hw>=right || t+h<=top || t>=bottom,item.id);
          }
        }
      }
    }
  }
});

test('Tabletop objects follow a moved table and never overlap', () => {
  for (const item of items.filter(i=>i.placement==='surface')) {
    const table = {item:'f_table',fx:.4,fy:.8};
    const pos = room.findLanding(item,.4,.68,[table],catalog,794,404);
    assert.equal(pos.support,table.item);
    table.fx = .41;
    assert.equal(room.resolvePlacedFreePos(pos,item,[table]).fx,.41);
    const other = items.find(i=>i.placement==='surface' && i!==item);
    const next = room.findLanding(other,.41,.68,[table,{...pos,item:item.id}],catalog,794,404);
    assert.ok(next);
    if (next.support) assert.ok(Math.abs(next.fx-table.fx)*794 >=
      (room.itemRenderBox(other,794,404).width+room.itemRenderBox(item,794,404).width)/2);
  }
});

test('TV follows its cabinet, but cannot snap through the fireplace', () => {
  const tv = catalog.f_home_tv;
  const cabinet = {item:'f_home_tvstand',room:'living',fx:.6975,fy:.9};
  const pos = room.findLanding(tv,.6975,.8,[cabinet],catalog,794,404,'living');
  assert.equal(pos.support,cabinet.item);
  cabinet.fx = .68;
  assert.equal(room.resolvePlacedFreePos(pos,tv,[cabinet]).fx,.68);
  cabinet.fx = .5;
  cabinet.fy = .78;
  assert.ok(!room.findLanding(tv,.5,.69,[cabinet],catalog,794,404,'living').support);
});

test('Moving an occupied cabinet from attic to living room accounts for the TV', () => {
  const tv = {item:'f_home_tv',room:'attic',support:'f_home_tvstand'};
  const cabinet = catalog.f_home_tvstand;
  const pos = room.findLanding(cabinet,.5,.83,[tv],catalog,794,404,'living');
  assert.ok(pos);
  const screen = room.resolvePlacedFreePos(tv,catalog[tv.item],[{...pos,item:cabinet.id}]);
  const size = room.itemRenderBox(catalog[tv.item],794,404);
  assert.ok(screen.fy-.88*size.height/404 >= .638 ||
    Math.abs(screen.fx-.5) >= .107 + size.width/1588);
  const empty = room.findLanding(cabinet,.5,.83,[{...tv,support:null}],catalog,794,404,'living');
  assert.equal(empty.fx,.5);
});

test('Breakfast and cactus share a desk or round table across reloads', () => {
  for (const id of ['main','study','living','attic']) {
    for (const table of [true,false]) {
      const entries = table ? [{item:'f_table',fx:.46,fy:.91,room:id}] : [];
      const x = table ? .46 : .21;
      for (const [item,dx] of [['f_home_plate',-.035],['f_cactus',.035]]) {
        const pos = room.findLanding(catalog[item],x+dx,table?.78:.68,entries,catalog,1024,521,id);
        if (!table && ['living','attic'].includes(id)) { assert.ok(!pos.support); continue; }
        assert.equal(pos.support,table?'f_table':'desk',id+item);
        const saved = JSON.parse(JSON.stringify({...pos,item,room:id}));
        entries.push(saved);
        assert.equal(room.resolvePlacedFreePos(saved,catalog[item],entries).fx,pos.fx);
      }
    }
  }
});
