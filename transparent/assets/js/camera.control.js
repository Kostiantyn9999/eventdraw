var CameraControl = function (scene, camera, controls, engine) {
  const main = this;

  main.camera = camera;
  main.engine = engine;

  main.backTemp = new THREE.Vector3(0, 1500, 0);

  // Camera Initial Position when switch virtual Tour mode.
  main.cameraInitialPos = new THREE.Vector3(0, 120, 0);

  main.fnInit = function () {
    main.createOrbitControl();

    main.lookPoint = new THREE.Vector3(0, 0, 0);

    const geometry = new THREE.RingGeometry(35, 40, 32);
    const material = new THREE.MeshBasicMaterial({
      color: 0xaaaaaa,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.y = 2;
    mesh.visible = false;

    this.mesh = mesh;
    scene.add(this.mesh);

    // Shared press-and-hold behavior for mouse, touch, pen and keyboard buttons.
    let activeNavigation = null;
    const stopNavigation = () => {
      if (!activeNavigation) return;
      const active = activeNavigation;
      activeNavigation = null;
      clearInterval(active.timer);
      active.button.classList.remove("is-pressed");
      if (active.pointerId !== undefined && active.button.hasPointerCapture(active.pointerId)) {
        active.button.releasePointerCapture(active.pointerId);
      }
    };
    const startNavigation = (button, action, pointerId, key) => {
      stopNavigation();
      button.classList.add("is-pressed");
      action();
      activeNavigation = { button, pointerId, key, timer: setInterval(action, 100) };
    };
    const pan = (forwardStep, rightStep) => {
      const forward = new THREE.Vector3();
      main.camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      const right = forward.clone().cross(new THREE.Vector3(0, 1, 0));
      const movement = forward.multiplyScalar(forwardStep).add(right.multiplyScalar(rightStep));
      main.lookPoint.copy(main.controls.target).add(movement);
      main.camera.position.add(movement);
      main.controls.target.copy(main.lookPoint);
      main.camera.updateProjectionMatrix();
      if (main.controls.enabled) main.controls.update();
    };
    const rotate = angle => {
      if (!main.controls.enabled) return;
      // rotateLeft is private in our bundled OrbitControls; rotate its camera offset instead.
      const offset = main.camera.position.clone().sub(main.controls.target);
      offset.applyAxisAngle(main.camera.up.clone().normalize(), -angle);
      main.camera.position.copy(main.controls.target).add(offset);
      main.controls.update();
    };
    const zoom = increment => {
      main.camera.zoom = THREE.MathUtils.clamp(main.camera.zoom + increment, 0.1, 10);
      main.camera.updateProjectionMatrix();
    };
    const actions = {
      "orbit-up": () => pan(10, 0),
      "orbit-down": () => pan(-10, 0),
      "orbit-left": () => pan(0, -10),
      "orbit-right": () => pan(0, 10),
      "orbit-rot-left": () => rotate(0.01),
      "orbit-rot-right": () => rotate(-0.01),
      "orbit-zoom-in": () => zoom(0.1),
      "orbit-zoom-out": () => zoom(-0.1),
    };
    Object.entries(actions).forEach(([id, action]) => {
      const button = document.getElementById(id);
      if (!button) return;
      button.addEventListener("pointerdown", event => {
        if (event.button !== 0 || event.isPrimary === false) return;
        event.preventDefault();
        event.stopPropagation();
        button.focus({ preventScroll: true });
        startNavigation(button, action, event.pointerId);
        button.setPointerCapture(event.pointerId);
      });
      button.addEventListener("lostpointercapture", () => {
        if (activeNavigation && activeNavigation.button === button) stopNavigation();
      });
      button.addEventListener("keydown", event => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat) return;
        startNavigation(button, action, undefined, event.key);
      });
      button.addEventListener("keyup", event => {
        if (event.key === " " || event.key === "Enter") event.preventDefault();
      });
      button.addEventListener("blur", () => {
        if (activeNavigation && activeNavigation.button === button) stopNavigation();
      });
      button.addEventListener("click", event => {
        event.stopPropagation();
        // Pointer and keyboard holds already acted; allow assistive-tech activation.
        if (event.detail === 0 && !activeNavigation) action();
      });
    });
    const stopPointerNavigation = event => {
      if (activeNavigation && activeNavigation.pointerId === event.pointerId) stopNavigation();
    };
    window.addEventListener("pointerup", stopPointerNavigation, true);
    window.addEventListener("pointercancel", stopPointerNavigation, true);
    window.addEventListener("keyup", event => {
      if (activeNavigation && activeNavigation.key === event.key) {
        event.preventDefault();
        stopNavigation();
      }
    }, true);
    window.addEventListener("blur", stopNavigation);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopNavigation();
    });
    const resetButton = document.getElementById("orbit-reset");
    if (resetButton) resetButton.addEventListener("pointerdown", event => event.stopPropagation());
    if (resetButton) resetButton.addEventListener("click", event => {
      event.stopPropagation();
      stopNavigation();
      if (main.mode === "tour") main.setMode("360");
      if (typeof TweenLite !== "undefined" && TweenLite.killTweensOf) TweenLite.killTweensOf(main.camera.position);
      main.controls.reset();
      main.lookPoint.copy(main.controls.target);
      main.camera.updateProjectionMatrix();
    });

    /** Action
     * eye height is moved up when key w
     * eye height is moved down when key s
     * move forwards/backwards/left/right
     * rotate left/right/up/down
     * http://stemkoski.github.io/Three.js/Chase-Camera.html
     */
    $(document).keypress((event) => {
      // console.log(event.which);
      if (this.mode !== "tour") return;
      if (event.target && (event.target.isContentEditable || (event.target.closest && event.target.closest("input, textarea, select, button, [role='textbox']")))) return;
      switch (event.which) {
        // keyboard W
        case 119:
          main.camera.translateZ(-10);
          break;
        // keyboard S
        case 115:
          main.camera.translateZ(10);
          break;
        // keyboard A
        case 97:
          main.camera.translateX(-10);
          break;
        // keyboard D
        case 100:
          main.camera.translateX(10);
          break;
        // keyboard Q
        case 113:
          main.camera.rotateOnAxis(new THREE.Vector3(0, 1, 0), 0.05);
          break;
        // keyboard E
        case 101:
          main.camera.rotateOnAxis(new THREE.Vector3(0, 1, 0), -0.05);
          break;
        // keyboard Z
        case 122: {
          const pos = main.camera.position.clone();
          if (pos.y + 10 < 200) {
            TweenLite.to(main.camera.position, 0.5, {
              x: pos.x,
              y: pos.y + 10,
              z: pos.z,
              ease: Cubic.easeInOut,
              delay: 0.02,
              onUpdate: () => {},
              onComplete: () => {
                main.camera.updateMatrix();
              },
            });
          }
          break;
        }
        // Keyboard C
        case 99: {
          const pos = main.camera.position.clone();
          if (pos.y - 10 > 0) {
            TweenLite.to(main.camera.position, 0.5, {
              x: pos.x,
              y: pos.y - 10,
              z: pos.z,
              ease: Cubic.easeInOut,
              delay: 0.02,
              onUpdate: () => {},
              onComplete: () => {
                main.camera.updateMatrix();
              },
            });
          }
          break;
        }
        default:
          break;
      }
    });
  };

  main.createOrbitControl = function () {
    if (main.controls) main.controls.dispose();

    main.camera.position.x = 0;
    main.camera.position.y = 1500;
    main.camera.position.z = 0;

    main.controls = new THREE.OrbitControls(
      main.camera,
      engine.renderer.domElement
    );
    main.controls.minPolarAngle = -Math.PI;
    main.controls.maxPolarAngle = Math.PI / 2 - 0.1;

    // main.controls.enableDamping = true; // an animation loop is required when either damping or auto-rotation are enabled
    // main.controls.dampingFactor = 0.5;
    main.controls.screenSpacePanning = false;
    main.controls.update();

    main.controls.addEventListener("start", function () {});
    main.controls.addEventListener("end", function () {});
    main.controls.addEventListener("change", function () {
      main.mesh.position.copy(main.controls.target.setY(3));
    });
  };

  main.createFirstViewControl = function () {};

  main.setCameraType = function (type) {
    main.engine.switchCamera(type);
  };

  main.setMode = function (mode) {
    if (mode === "views") {
      $(".sidebar").css("width", "0");
      document.getElementById("setting-views").style.width = "250px";
    } else {
      this.mode = mode;
      main.engine.switchCamera(true);
      this.resetView(mode);
    }

    $("#mode-selection div:not(#measurement-button).active").removeClass("active");
    $('#mode-selection div[data-mode="' + mode + '"]').addClass("active");
  };

  main.resetView = function (mode) {
    if (main.clearTourListeners) {
      main.clearTourListeners();
      main.clearTourListeners = null;
    }
    if (this.mode === "360") {
      main.camera.position.copy(main.backTemp.clone());

      TweenLite.to(main.camera.position, 2, {
        x: 0,
        y: 1500,
        z: 0,
        ease: Cubic.easeInOut,
        delay: 0.02,
        onUpdate: () => {},
        onComplete: () => {
          main.camera.updateMatrix();
        },
      });

      main.controls.enabled = true;
    } else if (this.mode === "tour") {
      const viewport = main.engine.renderer.domElement;
      let isUserInteracting = false,
        activePointerId = null,
        onPointerDownMouseX = 0,
        onPointerDownMouseY = 0,
        lon = 0,
        onPointerDownLon = 0,
        lat = 0,
        onPointerDownLat = 0,
        phi = 0,
        theta = 0;

      main.controls.enabled = false;
      main.camera.position.copy(main.backTemp.clone());

      TweenLite.to(main.camera.position, 2, {
        x: main.cameraInitialPos.x,
        y: main.cameraInitialPos.y,
        z: main.cameraInitialPos.z,
        ease: Cubic.easeInOut,
        delay: 0.02,
        onUpdate: () => {},
        onComplete: () => {
          main.camera.lookAt(new THREE.Vector3(100, 120, 0));
          main.camera.updateMatrix();
        },
      });

      viewport.addEventListener("pointerdown", onPointerDown, false);
      viewport.addEventListener("wheel", onDocumentMouseWheel, { passive: false });
      window.addEventListener("blur", stopTourPointer);

      main.clearTourListeners = () => {
        viewport.removeEventListener("pointerdown", onPointerDown);
        viewport.removeEventListener("wheel", onDocumentMouseWheel);
        window.removeEventListener("blur", stopTourPointer);
        stopTourPointer();
      };

      function onPointerDown(event) {
        if (event.isPrimary === false || event.button !== 0) return;
        isUserInteracting = true;
        activePointerId = event.pointerId;
        onPointerDownMouseX = event.clientX;
        onPointerDownMouseY = event.clientY;
        onPointerDownLon = lon;
        onPointerDownLat = lat;
        document.addEventListener("pointermove", onPointerMove);
        document.addEventListener("pointerup", onPointerUp);
        document.addEventListener("pointercancel", onPointerUp);
      }

      function onPointerMove(event) {
        // if (event.isPrimary === false) return;
        // lon = (onPointerDownMouseX - event.clientX) * 0.1 + onPointerDownLon;
        // lat = (event.clientY - onPointerDownMouseY) * 0.1 + onPointerDownLat;
        //
        // lat = Math.max(-85, Math.min(85, lat));
        // phi = THREE.MathUtils.degToRad(90 - lat);
        // theta = THREE.MathUtils.degToRad(lon);
        //
        // const x = 500 * Math.sin(phi) * Math.cos(theta);
        // const y = 500 * Math.cos(phi);
        // const z = 500 * Math.sin(phi) * Math.sin(theta);
        //
        // main.camera.lookAt(x, y, z);
        if (event.isPrimary === false || !isUserInteracting || event.pointerId !== activePointerId) return;
        const rect = viewport.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
          stopTourPointer();
          return;
        }

        lon = (onPointerDownMouseX - event.clientX) * -0.001;
        onPointerDownMouseX = event.clientX;
        onPointerDownMouseY = event.clientY;

        main.camera.rotateOnAxis(new THREE.Vector3(0, 1, 0), lon);
      }

      function onPointerUp(event) {
        if (event.isPrimary === false || event.pointerId !== activePointerId) return;
        stopTourPointer();
      }

      function stopTourPointer() {
        isUserInteracting = false;
        activePointerId = null;
        document.removeEventListener("pointermove", onPointerMove);
        document.removeEventListener("pointerup", onPointerUp);
        document.removeEventListener("pointercancel", onPointerUp);
      }

      function onDocumentMouseWheel(event) {
        event.preventDefault();
        const fov = main.camera.fov + event.deltaY * 0.05;
        main.camera.fov = THREE.MathUtils.clamp(fov, 10, 75);
        main.camera.updateProjectionMatrix();
      }
    }
  };

  main.setCamera = function (camera) {
    if (main.camera) {
      main.backTemp.copy(main.camera.position.clone());
    }

    main.camera = camera;

    main.controls.dispose();
    main.createOrbitControl();
  };

  main.getParameter = function () {
    return main.camera.position;
  };

  main.getFloorRect = function () {
    return { width: main.engine.width, height: main.engine.height };
  };

  main.setCameraInitialPosition = (x, y) => {
    main.cameraInitialPos.setX(x);
    main.cameraInitialPos.setZ(y);
  };

  main.setCameraDefaultHeight = (height) => {
    main.cameraInitialPos.setY(height);
    console.log(height);
  };

  main.setParameter = function (distance, theta, phi) {};

  main.fnRender = function () {
    if (main.controls.enabled) main.controls.update();
  };

  main.fnInit();
};
