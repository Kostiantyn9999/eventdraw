/* Presentation behaviour for the existing Transparent viewer. */
document.addEventListener('DOMContentLoaded', function () {
  const menus = Array.from(document.querySelectorAll('.toolbar-menu'));
  menus.forEach(function (menu) {
    menu.querySelector('summary').addEventListener('click', function () {
      menus.forEach(function (other) { if (other !== menu) other.open = false; });
    });
    menu.querySelectorAll('button').forEach(function (button) {
      button.addEventListener('click', function () { menu.open = false; });
    });
  });
  document.addEventListener('click', function (event) {
    menus.forEach(function (menu) { if (!menu.contains(event.target)) menu.open = false; });
  });
  document.addEventListener('focusin', function (event) {
    menus.forEach(function (menu) { if (!menu.contains(event.target)) menu.open = false; });
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      menus.forEach(function (menu) {
        if (menu.open) {
          menu.open = false;
          menu.querySelector('summary').focus();
        }
      });
      hideTooltip();
    }
  });

  // Keep the div elements: existing camera handlers depend on div[data-mode].
  document.querySelectorAll('div.square-button[data-title]').forEach(function (button) {
    button.setAttribute('role', 'button');
    button.setAttribute('tabindex', '0');
    button.setAttribute('aria-label', button.dataset.title);
    button.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!event.repeat) button.click();
      }
    });
  });

  // Legacy tools still signal open/closed with an inline width. Keep that
  // contract while sharing one responsive panel width with the canvas layout.
  const panels = Array.from(document.querySelectorAll('.sidebar'));
  const panelTriggers = {
    mySidebar: '#btn-background',
    'setting-floor': '#btn-floor',
    'setting-wall': '#btn-setting-wall',
    'setting-pos-size': '#btn-setting-pos-size',
    'setting-environment': '#btn-setting-environment',
    'setting-views': '[data-mode="views"]'
  };
  const syncPanels = function () {
    document.body.classList.toggle('transparent-panel-open', panels.some(function (panel) {
      return parseFloat(panel.style.width) > 0;
    }));
    panels.forEach(function (panel) {
      const open = parseFloat(panel.style.width) > 0;
      panel.classList.toggle('is-open', open);
      panel.inert = !open;
      panel.setAttribute('aria-hidden', String(!open));
      const trigger = document.querySelector(panelTriggers[panel.id] || 'none');
      if (trigger) {
        trigger.setAttribute('aria-controls', panel.id);
        trigger.setAttribute('aria-expanded', String(open));
      }
    });
  };
  const panelObserver = new MutationObserver(syncPanels);
  panels.forEach(function (panel) {
    panelObserver.observe(panel, { attributes: true, attributeFilter: ['style'] });
    const collapse = panel.querySelector('.closebtn');
    if (collapse) collapse.addEventListener('click', function () {
      const trigger = document.querySelector(panelTriggers[panel.id] || 'none');
      if (trigger) trigger.focus();
    });
  });
  syncPanels();

  document.querySelectorAll('#navigationMenu a').forEach(function (link) {
    link.addEventListener('click', function (event) { event.preventDefault(); });
  });

  document.querySelectorAll('.geColorBtn').forEach(function (button) {
    const row = button.closest('.property-title');
    const label = row && row.querySelector('span');
    const panel = button.closest('.sidebar');
    const heading = panel && panel.querySelector('.panel-header h4');
    button.type = 'button';
    button.setAttribute('aria-label', [heading && heading.textContent, label ? label.textContent : 'Choose colour'].filter(Boolean).join(' '));
  });
  document.querySelectorAll('.light-field').forEach(function (field) {
    const label = field.querySelector('label');
    const number = field.querySelector('input[type="number"]');
    label.id = label.htmlFor + '-label';
    number.setAttribute('aria-labelledby', label.id);
  });

  const guide = document.getElementById('transparent-guide');
  document.getElementById('help-button').addEventListener('click', function () { guide.showModal(); });

  const tooltip = document.getElementById('transparent-tooltip');
  let tooltipOwner = null;
  let tooltipTimer;

  function hideTooltip() {
    clearTimeout(tooltipTimer);
    tooltip.hidden = true;
    if (tooltipOwner) {
      const descriptions = (tooltipOwner.getAttribute('aria-describedby') || '').split(' ').filter(function (id) {
        return id && id !== tooltip.id;
      });
      if (descriptions.length) tooltipOwner.setAttribute('aria-describedby', descriptions.join(' '));
      else tooltipOwner.removeAttribute('aria-describedby');
    }
    tooltipOwner = null;
  }

  function showTooltip(control, immediate) {
    hideTooltip();
    if (!control || control.disabled) return;
    tooltipOwner = control;
    tooltipTimer = setTimeout(function () {
      let label = control.dataset.title;
      if (control.id === 'lock') label = control.classList.contains('lock') ? 'Unlock shapes' : 'Lock shapes';
      if (control.id === 'full-screen-button') label = document.fullscreenElement ? 'Exit full screen' : 'Enter full screen';
      // Fullscreen's existing handler writes a native title; use one tooltip.
      control.removeAttribute('title');
      control.setAttribute('aria-label', label);
      tooltip.textContent = label;
      tooltip.hidden = false;
      const rect = control.getBoundingClientRect();
      const box = tooltip.getBoundingClientRect();
      let left = rect.left + (rect.width - box.width) / 2;
      let top = rect.bottom + 8;
      if (control.closest('.menu')) {
        left = rect.left - box.width - 10;
        top = rect.top + (rect.height - box.height) / 2;
      } else if (control.closest('.navigation')) {
        const navigation = control.closest('.navigation').getBoundingClientRect();
        left = navigation.left - box.width - 8;
        top = rect.top + (rect.height - box.height) / 2;
        if (left < 8) {
          left = navigation.left;
          top = navigation.bottom + 8;
        }
      } else if (top + box.height > window.innerHeight - 8) {
        top = rect.top - box.height - 8;
      }
      tooltip.style.left = Math.max(8, Math.min(left, window.innerWidth - box.width - 8)) + 'px';
      tooltip.style.top = Math.max(8, Math.min(top, window.innerHeight - box.height - 8)) + 'px';
      const descriptions = control.getAttribute('aria-describedby');
      control.setAttribute('aria-describedby', descriptions ? descriptions + ' ' + tooltip.id : tooltip.id);
    }, immediate ? 0 : 220);
  }

  document.addEventListener('pointerover', function (event) {
    if (event.pointerType === 'touch') return;
    const control = event.target.closest('[data-title]');
    if (control && !control.contains(event.relatedTarget)) showTooltip(control, false);
  });
  document.addEventListener('pointerout', function (event) {
    if (tooltipOwner && tooltipOwner.contains(event.target) && !tooltipOwner.contains(event.relatedTarget)) hideTooltip();
  });
  document.addEventListener('focusin', function (event) {
    const control = event.target.closest('[data-title]');
    if (control) showTooltip(control, true);
  });
  document.addEventListener('focusout', function (event) {
    if (tooltipOwner && tooltipOwner.contains(event.target)) hideTooltip();
  });
  document.addEventListener('pointerdown', hideTooltip);
  document.addEventListener('scroll', hideTooltip, true);
  window.addEventListener('resize', hideTooltip);
  window.addEventListener('blur', hideTooltip);

  const rangePainters = [];
  document.querySelectorAll('input[type="range"]').forEach(function (input) {
    const paint = function () {
      const minimum = Number(input.min) || 0;
      const maximum = input.max === '' ? 100 : Number(input.max);
      const progress = maximum > minimum ? (Number(input.value) - minimum) / (maximum - minimum) * 100 : 0;
      input.style.setProperty('--range-progress', progress + '%');
    };
    rangePainters.push(paint);
    paint();
    input.addEventListener('input', paint);
    input.addEventListener('change', paint);
    // Lighting number fields set the paired range value via jQuery.
    const numberInput = input.parentElement.querySelector('input[type="number"]');
    if (numberInput) {
      numberInput.addEventListener('input', function () { setTimeout(paint, 0); });
      numberInput.addEventListener('change', function () { setTimeout(paint, 0); });
    }
  });
  // Presets update range values programmatically without firing input events.
  ['choose-theme-selection', 'btn-reset-theme', 'btn-setting-environment'].forEach(function (id) {
    document.getElementById(id).addEventListener('click', function () {
      setTimeout(function () { rangePainters.forEach(function (paint) { paint(); }); }, 0);
    });
  });
});
