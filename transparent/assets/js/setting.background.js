var SettingBackground = function () {
  const main = this;
  this.newOnBackground = $.Callbacks();

  this.defaultColor = "linear-gradient(0.0deg,rgba(255,255,255,1) 0.0,rgba(255,255,255,1) 100.0%)";
  this.colorType = "linear-gradient";
  this.colorArray = [
    { color: "rgba(255,255,255,1)", per: 0 },
    { color: "rgba(255,255,255,1)", per: 100 },
  ];

  this.angle = 0;

  main.init = function () {
    this.parentElement = document.getElementById("color-setting");
    this.parentTextureElement = document.getElementById("ground-setting");

    $.getJSON("./assets/data/color.json").then((data) => {
      data.forEach((element) => {
        var colorElement = document.createElement("div");
        colorElement.classList.add("wall-color-element");

        colorElement.style.cssText = `background: rgb(${element.r}, ${element.g}, ${element.b})`;
        this.parentElement.append(colorElement);

        colorElement.addEventListener("click", () => {
          main.colorType = "linear-gradient";
          main.colorArray = [
            { color: "rgba(85,84,106,1)", per: 0 },
            {
              color: `rgba(${element.r},${element.g},${element.b},1)`,
              per: 20,
            },
            {
              color: `rgba(${element.r},${element.g},${element.b},1)`,
              per: 80,
            },
            { color: "rgba(85,84,106,1)", per: 100 },
          ];
          main.angle = 0;

          const backgroundStyle = `linear-gradient(0deg, rgba(85,84,106,1) 0%, rgba(${element.r},${element.g},${element.b},1) 20%, rgba(${element.r},${element.g},${element.b},1) 80%, rgba(85,84,106,1) 100%)`;

          // main.scene.background = new THREE.Color().setRGB(element.r/ 256, element.g / 256, element.b / 256);
          // main.scene.fog =  new THREE.Fog( new THREE.Color().setRGB(element.r/ 256, element.g / 256, element.b / 256), 500, 10000 );
          this.newOnBackground.fire(backgroundStyle);
        });
      });
    });

    $("#btn-background").click(() => {
      // $("mySidebar").style({});

      $(".sidebar").css("width", "0");
      document.getElementById("mySidebar").style.width = "250px";
    });

    $("#btn-close-sliderbar").click(() => {
      document.getElementById("mySidebar").style.width = "0";
    });

    // $.getJSON("./assets/data/ground.json")
    // .then((data) =>  {
    //     data.maps.forEach(element => {
    //         var colorElement = document.createElement("div");
    //         colorElement.classList.add("wall-color-element");
    //         colorElement.style.cssText = `background: url('assets/${element.path}'); background-size: contain;`;
    //         this.parentTextureElement.append(colorElement);

    //         colorElement.addEventListener("click", () => {
    //             var texture = new THREE.TextureLoader().load( "assets/" + element.path );
    //             texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    //             texture.offset.set( 0, 0 );
    //             texture.repeat.set(10, 10);
    //             // texture.repeat.set(100, 100);
    //             texture.anisotropy = 16;

    //             main.plane.material.map = texture;
    //             main.plane.material.needsUpdate= true;
    //         });
    //     });
    // });

    $("#chb-ground").change(function (e) {
      const checked = $(this).prop("checked");

      if (checked) {
        const opacity = { opacity: 1 };
        TweenLite.to(opacity, 1, {
          opacity: 0,
          ease: Cubic.easeInOut,
          delay: 0.02,
          onUpdate: () => {
            main.plane.material.opacity = opacity.opacity;
            main.plane.material.needsUpdate = true;
          },
          onComplete: () => {
            // main.camera.updateMatrix();
          },
        });
      } else {
        const opacity = { opacity: 0 };
        TweenLite.to(opacity, 1, {
          opacity: 1,
          ease: Cubic.easeInOut,
          delay: 0.02,
          onUpdate: () => {
            main.plane.material.opacity = opacity.opacity;
            main.plane.material.needsUpdate = true;
          },
          onComplete: () => {
            // main.camera.updateMatrix();
          },
        });
      }
    });

    $("#background-picker")
      .colpick({
        layout: "hex",
        submit: 0,
        colorScheme: "light",
        color: "ffffff",
        onChange: function (hsb, hex, rgb) {
          main.colorType = "solid";
          main.colorArray = [{ color: `#${hex}` }];

          const backgroundStyle = `#${hex}`;
          main.newOnBackground.fire(backgroundStyle);
          // main.scene.background = new THREE.Color().setRGB(rgb.r/ 256, rgb.g / 256, rgb.b / 256);
          // main.scene.fog =  new THREE.Fog( new THREE.Color().setRGB(rgb.r/ 256, rgb.g / 256, rgb.b / 256), 500, 10000 );
        },
      })
      .keyup(function () {
        if (typeof this.value === "string") $(this).colpickSetColor(this.value);
      });

    var xncolorpicker = new XNColorPicker({
      selector: "#background-gradient-picker",
      color: main.defaultColor,
      showprecolor: true,
      prevcolors: null,
      showhistorycolor: true,
      historycolornum: 16,
      format: "hsla",
      showPalette: true,
      show: false,
      lang: "en",
      colorTypeOption: "linear-gradient",
      canMove: false,
      alwaysShow: false,
      autoConfirm: true,
      onError: function (e) {},
      onCancel: function (color) {
        console.log("cancel", color);
      },
      onChange: function (color) {
        main.colorType = "linear-gradient";
        main.colorArray = color.color.arry.colors;
        main.angle = color.color.arry.angle;

        document.body.style.background = color.color.str;
      },
      onConfirm: function (color) {
        // console.log("confirm",color)
        // linear-gradient(0.0deg,rgba(185,110,235,1) 0.0,rgba(255,193,5,1) 51.0%)
      },
    });
    main.gradientPicker = xncolorpicker;
    TransparentPickers.registerGradient(xncolorpicker, document.getElementById("background-gradient-picker"));

    $("#btn-reset-background").click(() => {
      this.newOnBackground.fire(main.defaultColor);
      TransparentPickers.syncSolid("#background-picker", "ffffff");
    });

    this.fireOnBackground(this._fnOnBackground);
    this.newOnBackground.fire(main.defaultColor);
  };

  main.setPlaneObject = function (model) {
    this.plane = model;
  };

  main.fireOnBackground = (callback) => {
    this.newOnBackground.add(callback);
  };

  main._fnOnBackground = (backgroundStyle) => {
    document.body.style.background = backgroundStyle;
    if (backgroundStyle.indexOf("gradient(") !== -1) {
      // Presets, Reset and imported plans also need to update the gradient
      // button and the colour the plugin restores the next time it opens.
      const picker = main.gradientPicker;
      const previous = {
        lastColor: picker.lastColor,
        gradientColor: picker.gradientColor,
        currentColorType: picker.currentColorType,
        color: picker.color,
        gradientIndex: picker.gradientIndex,
      };
      try {
        // XN splits gradient stops on commas after masking rgba()/hsla().
        // Normalize saved rgb()/hsl() stops through the browser first; this
        // also accepts modern space-separated colour syntax without changing
        // the actual background CSS that the browser already rendered.
        const colorParser = document.createElement("canvas").getContext("2d");
        const pickerStyle = backgroundStyle.replace(/\b(?:rgba?|hsla?)\([^)]*\)/gi, function (color) {
          colorParser.fillStyle = color;
          return colorParser.fillStyle;
        });
        if (picker.dom) {
          picker.setColor(pickerStyle);
        } else {
          picker.lastColor = pickerStyle;
          picker.initColorFormat(pickerStyle, true);
          picker.changeCurColorDom();
        }
        main.colorType = "linear-gradient";
        main.colorArray = picker.gradientColor.arry.colors;
        main.angle = picker.gradientColor.arry.angle;
      } catch (error) {
        // Older picker code cannot represent every CSS colour function.
        // Keep a valid saved background from interrupting the rest of loading.
        Object.assign(picker, previous);
        picker.curcolordom.style.background = backgroundStyle;
      }
    } else {
      const hex = new THREE.Color(backgroundStyle).getHexString();
      main.colorType = "solid";
      main.colorArray = [{ color: "#" + hex }];
      TransparentPickers.syncSolid("#background-picker", hex);
    }
  };

  main.init();
};
