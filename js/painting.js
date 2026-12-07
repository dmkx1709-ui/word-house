/* 单词小屋 · 画架 */
(function () {
  'use strict';

  var colors = [
    { name: '红色', en: 'red', value: '#e35d63' },
    { name: '橙色', en: 'orange', value: '#ed9745' },
    { name: '黄色', en: 'yellow', value: '#f1c43e' },
    { name: '绿色', en: 'green', value: '#59a46f' },
    { name: '蓝色', en: 'blue', value: '#4d85d5' },
    { name: '紫色', en: 'purple', value: '#9670c8' },
    { name: '粉色', en: 'pink', value: '#e883b6' },
    { name: '黑色', en: 'black', value: '#394056' }
  ];
  var historyLimit = 8;

  function normalizePainting(value) {
    return typeof value === 'string' && value.length < 1200000 &&
      /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : '';
  }

  function create(dialog, save, speak) {
    var canvas = dialog.querySelector('canvas');
    var context = canvas.getContext('2d', { willReadFrequently: true });
    var palette = dialog.querySelector('#paintPalette');
    var eraser = dialog.querySelector('#paintEraser');
    var undo = dialog.querySelector('#paintUndo');
    var clear = dialog.querySelector('#paintClear');
    var storageStatus = dialog.querySelector('#paintStorageStatus');
    var choice = 0;
    var stroke = null;
    var history = [];
    var loading = false;
    var openCount = 0;

    palette.innerHTML = colors.map(function (color, index) {
      return '<button type="button" class="paint-color" data-color="' + index + '" style="--paint-color:' +
        color.value + '" aria-label="' + color.name + '" title="' + color.name + '"></button>';
    }).join('');
    var swatches = palette.querySelectorAll('[data-color]');

    function updateTools() {
      swatches.forEach(function (button, index) {
        button.setAttribute('aria-pressed', String(index === choice));
      });
      eraser.setAttribute('aria-pressed', String(choice === -1));
      undo.disabled = loading || history.length === 0;
      clear.disabled = loading;
    }

    function remember() {
      history.push(context.getImageData(0, 0, canvas.width, canvas.height));
      if (history.length > historyLimit) history.shift();
    }

    function savePainting(image) {
      storageStatus.textContent = save(image) ? '' : '这台设备暂时存不下这幅画。';
    }

    function point(event) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) * canvas.width / rect.width,
        y: (event.clientY - rect.top) * canvas.height / rect.height
      };
    }

    function startStroke(event) {
      if (loading || stroke || event.button !== 0) return;
      event.preventDefault();
      remember();
      var first = point(event);
      stroke = { id: event.pointerId, previous: first };
      canvas.setPointerCapture(event.pointerId);
      context.globalCompositeOperation = choice === -1 ? 'destination-out' : 'source-over';
      context.lineWidth = choice === -1 ? 22 : 6;
      context.strokeStyle = choice === -1 ? '#000000' : colors[choice].value;
      context.fillStyle = context.strokeStyle;
      context.lineCap = 'round';
      context.beginPath();
      context.arc(first.x, first.y, context.lineWidth / 2, 0, Math.PI * 2);
      context.fill();
    }

    function drawStroke(event) {
      if (!stroke || event.pointerId !== stroke.id) return;
      var next = point(event);
      context.beginPath();
      context.moveTo(stroke.previous.x, stroke.previous.y);
      context.lineTo(next.x, next.y);
      context.stroke();
      stroke.previous = next;
    }

    function finishStroke(event) {
      if (!stroke || (event && event.pointerId !== stroke.id)) return;
      stroke = null;
      context.globalCompositeOperation = 'source-over';
      savePainting(canvas.toDataURL('image/png'));
      updateTools();
    }

    function open(previous) {
      if (dialog.open) return;
      var serial = ++openCount;
      history = [];
      loading = !!previous;
      context.clearRect(0, 0, canvas.width, canvas.height);
      storageStatus.textContent = '';
      dialog.showModal();
      updateTools();
      if (!previous) return;

      var image = new Image();
      image.onload = function () {
        if (serial !== openCount) return;
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        loading = false;
        updateTools();
      };
      image.onerror = function () {
        if (serial !== openCount) return;
        loading = false;
        updateTools();
      };
      image.src = previous;
    }

    canvas.addEventListener('pointerdown', startStroke);
    canvas.addEventListener('pointermove', drawStroke);
    canvas.addEventListener('pointerup', finishStroke);
    canvas.addEventListener('pointercancel', finishStroke);
    canvas.addEventListener('lostpointercapture', finishStroke);
    palette.addEventListener('click', function (event) {
      var button = event.target.closest('[data-color]');
      if (!button) return;
      choice = Number(button.dataset.color);
      speak(colors[choice].en);
      updateTools();
    });
    eraser.addEventListener('click', function () {
      choice = -1;
      updateTools();
    });
    undo.addEventListener('click', function () {
      if (stroke || !history.length) return;
      context.putImageData(history.pop(), 0, 0);
      savePainting(canvas.toDataURL('image/png'));
      updateTools();
    });
    clear.addEventListener('click', function () {
      if (loading || stroke) return;
      remember();
      context.clearRect(0, 0, canvas.width, canvas.height);
      savePainting('');
      updateTools();
    });
    dialog.querySelector('#paintClose').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('close', function () {
      openCount++;
      finishStroke();
      history = [];
    });
    window.addEventListener('pagehide', function () { finishStroke(); });
    return { open: open };
  }

  window.WORD_HOUSE_PAINTING = { normalize: normalizePainting, create: create };
})();
