/* Position the existing colour-picker plugins against their visible swatches.
   Their markup, input styles, colour conversion and change callbacks stay intact. */
;(function () {
  'use strict';

  let currentPicker = null;
  let changingTrigger = null;
  const gap = 8;

  function isVisible(popup) {
    return popup && popup.isConnected && getComputedStyle(popup).display !== 'none';
  }

  function setExpanded(entry, expanded) {
    if (entry.anchor.matches('button')) {
      entry.anchor.setAttribute('aria-expanded', String(expanded));
      if (entry.popup.id) entry.anchor.setAttribute('aria-controls', entry.popup.id);
    }
  }

  function clearCurrent(entry) {
    setExpanded(entry, false);
    if (currentPicker === entry) currentPicker = null;
  }

  function closeCurrent(restoreFocus) {
    const entry = currentPicker;
    if (!entry) return;
    currentPicker = null;
    const wasVisible = isVisible(entry.popup);
    if (wasVisible) entry.close();
    setExpanded(entry, false);
    if (restoreFocus && wasVisible && entry.anchor.isConnected) entry.anchor.focus({ preventScroll: true });
  }

  function positionPopup(popup, anchor) {
    const wasHidden = getComputedStyle(popup).display === 'none';
    const oldDisplay = popup.style.display;
    const oldVisibility = popup.style.visibility;
    // Colpick calls onShow while hidden. Measure its actual compact layout,
    // rather than the hard-coded 346px width in its legacy positioning logic.
    if (wasHidden) {
      popup.style.visibility = 'hidden';
      popup.style.display = 'block';
    }
    popup.style.position = 'fixed';
    const viewport = window.visualViewport;
    const viewLeft = viewport ? viewport.offsetLeft : 0;
    const viewTop = viewport ? viewport.offsetTop : 0;
    const viewWidth = viewport ? viewport.width : document.documentElement.clientWidth;
    const viewHeight = viewport ? viewport.height : document.documentElement.clientHeight;
    const bounds = anchor.getBoundingClientRect();
    const box = popup.getBoundingClientRect();
    const minimumLeft = viewLeft + gap;
    const minimumTop = viewTop + gap;
    const maximumLeft = Math.max(minimumLeft, viewLeft + viewWidth - box.width - gap);
    const maximumTop = Math.max(minimumTop, viewTop + viewHeight - box.height - gap);
    let top = bounds.bottom + gap;
    const above = bounds.top - box.height - gap;
    if (top + box.height > viewTop + viewHeight - gap && above >= minimumTop) top = above;
    popup.style.left = Math.max(minimumLeft, Math.min(bounds.right - box.width, maximumLeft)) + 'px';
    popup.style.top = Math.max(minimumTop, Math.min(top, maximumTop)) + 'px';
    if (wasHidden) {
      popup.style.display = oldDisplay;
      popup.style.visibility = oldVisibility;
    }
  }

  function activate(entry) {
    if (currentPicker && currentPicker.popup !== entry.popup) closeCurrent(false);
    currentPicker = entry;
    positionPopup(entry.popup, entry.anchor);
    setExpanded(entry, true);
  }

  function paintSwatch(trigger, color) {
    const anchor = trigger.matches('.geColorBtn') ? trigger : trigger.querySelector('.geColorBtn');
    if (!anchor) return;
    const preview = anchor.querySelector('div') || anchor;
    preview.style.background = typeof color === 'string'
      ? '#' + color.replace(/^#/, '')
      : 'rgb(' + color.r + ', ' + color.g + ', ' + color.b + ')';
  }

  // Hook the public initialization API so asynchronously created material
  // swatches (.color-pan/.gradient-pan) receive the same placement behavior.
  const originalColpick = jQuery.fn.colpick;
  jQuery.fn.colpick = function (options) {
    return this.each(function () {
      const trigger = this;
      const swatch = trigger.matches('.geColorBtn') ? trigger : trigger.querySelector('.geColorBtn');
      const settings = jQuery.extend({}, options);
      const onShow = settings.onShow;
      const onHide = settings.onHide;
      const onChange = settings.onChange;
      // Keep the row's public Colpick API, but bind user interaction only to its
      // colour button. A click on the field label must not open the popup.
      if (swatch && swatch !== trigger) settings.showEvent = 'transparentcolpickopen';
      settings.onChange = function (hsb, hex) {
        paintSwatch(trigger, hex);
        const previousTrigger = changingTrigger;
        changingTrigger = trigger;
        try {
          if (onChange) return onChange.apply(this, arguments);
        } finally {
          changingTrigger = previousTrigger;
        }
      };
      settings.onShow = function (popup) {
        const result = onShow && onShow.apply(this, arguments);
        if (result === false) return false;
        const trigger = this;
        const anchor = trigger.matches('.geColorBtn') ? trigger : trigger.querySelector('.geColorBtn') || trigger;
        const entry = {
          anchor,
          popup,
          close: function () {
            jQuery(trigger).colpickHide();
            if (onHide) onHide.call(trigger, popup);
          }
        };
        activate(entry);
        return result;
      };
      settings.onHide = function (popup) {
        const result = onHide && onHide.apply(this, arguments);
        if (result !== false && currentPicker && currentPicker.popup === popup) clearCurrent(currentPicker);
        return result;
      };
      originalColpick.call(jQuery(trigger), settings);
      if (swatch && swatch !== trigger) {
        jQuery(swatch).off('click.transparentPicker').on('click.transparentPicker', function () {
          jQuery(trigger).colpickShow();
        });
      }
    });
  };

  window.TransparentPickers = {
    syncSolid: function (selector, color) {
      jQuery(selector).each(function () {
        // colpickSetColor updates its fields without firing onChange, so
        // restoring a model or choosing a preset cannot re-apply scene edits.
        // Preserve the in-progress hue when the user drags through grey/black;
        // converting that live RGB value back to HSB would reset the hue to 0.
        if (this !== changingTrigger) jQuery(this).colpickSetColor(color);
        paintSwatch(this, color);
      });
    },
    registerGradient: function (picker, anchor) {
      const originalPosition = picker.setPosition;
      const originalChangeShow = picker.changeShow;
      picker.setPosition = function () {
        originalPosition.apply(this, arguments);
        if (!this.dom || !this.show || this.moved) return;
        activate({
          anchor,
          popup: this.dom,
          // Match the plugin's own outside-click behavior; auto-confirmed
          // changes remain applied, and its cancellation callback still runs.
          close: function () { picker.cancleFun(); }
        });
      };
      picker.changeShow = function () {
        const previousPopup = this.dom;
        const result = originalChangeShow.apply(this, arguments);
        if (!this.dom && currentPicker && currentPicker.popup === previousPopup) clearCurrent(currentPicker);
        return result;
      };
      // XN attaches its opening click to the inner colour div. Make the
      // swatch's padding and keyboard-generated button clicks open it too.
      anchor.addEventListener('click', function (event) {
        if (event.target === anchor) picker.changeShow();
      });
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    document.addEventListener('pointerdown', function (event) {
      if (currentPicker && !currentPicker.popup.contains(event.target) && !currentPicker.anchor.contains(event.target)) closeCurrent(false);
    }, true);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && currentPicker) {
        event.preventDefault();
        closeCurrent(true);
      }
    });
    document.addEventListener('scroll', function (event) {
      if (!currentPicker || currentPicker.popup.contains(event.target)) return;
      if (event.target === document || event.target.contains(currentPicker.anchor)) closeCurrent(false);
    }, true);
    window.addEventListener('resize', function () { closeCurrent(false); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', function () {
        if (currentPicker && isVisible(currentPicker.popup)) positionPopup(currentPicker.popup, currentPicker.anchor);
      });
      window.visualViewport.addEventListener('scroll', function () {
        if (currentPicker && isVisible(currentPicker.popup)) positionPopup(currentPicker.popup, currentPicker.anchor);
      });
    }
    const panels = document.querySelectorAll('.sidebar, .notification-container');
    const observer = new MutationObserver(function () { closeCurrent(false); });
    panels.forEach(function (panel) {
      observer.observe(panel, { attributes: true, attributeFilter: ['style', 'class'] });
    });
  });
}());
