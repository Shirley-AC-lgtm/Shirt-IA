// ============================================================
// SHIR AI — 3D AVATAR SYSTEM (AUTO-CENTERED & VOICE REACTIVE)
// ============================================================

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const canvas = document.getElementById("avatarCanvas");

if (canvas) {
    const container = canvas.parentElement;
    let width = container.clientWidth;
    let height = container.clientHeight;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(28, width / height, 0.1, 100);
    camera.position.set(0, 0, 4.8);

    const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);

    const avatar = new THREE.Group();
    scene.add(avatar);

    // Iluminación holográfica mejorada
    const ambientLight = new THREE.AmbientLight(0x6366f1, 0.9);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0x7dd3fc, 2.6);
    keyLight.position.set(-2, 2.5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa855f7, 2.2);
    rimLight.position.set(2.5, 1.5, -2);
    scene.add(rimLight);

    const frontLight = new THREE.PointLight(0xffffff, 1.4, 8);
    frontLight.position.set(0, 0.2, 3);
    scene.add(frontLight);

    // Carga del modelo 3D
    const loader = new GLTFLoader();
    let loadedModel = null;

    loader.load(
        "../models/ShirtAI.glb",
        function (gltf) {
            const model = gltf.scene;
            loadedModel = model;

            const textureLoader = new THREE.TextureLoader();
            const shirTexture = textureLoader.load("../textures/ShirtAI_Texture.png");
            shirTexture.flipY = false;

            model.traverse((obj) => {
                if (obj.isMesh) {
                    obj.material.map = shirTexture;
                    obj.material.needsUpdate = true;
                }
            });

            // Centrado automático usando BoundingBox (evita que se corte la cabeza)
            const box = new THREE.Box3().setFromObject(model);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());

            model.position.sub(center); // Centra el modelo en (0, 0, 0)

            const maxDim = Math.max(size.x, size.y, size.z);
            const targetScale = 2.2 / (maxDim || 1);
            model.scale.setScalar(targetScale);

            avatar.add(model);
            console.log("Shir AI 3D model centrado y cargado.");
        },
        undefined,
        function (error) {
            console.warn("No se encontró ShirtAI.glb todavía (modo ondas sigue activo):", error);
        }
    );

    // Estado externo controlado desde script.js
    window.shirAvatarState = {
        isSpeaking: false,
        isListening: false,
        audioLevel: 0
    };

    const clock = new THREE.Clock();

    function animate() {
        requestAnimationFrame(animate);
        const time = clock.getElapsedTime();

        const state = window.shirAvatarState;
        const speed = state.isSpeaking ? 1.8 : 0.5;
        const pulse = state.isSpeaking ? (1 + state.audioLevel * 0.04) : 1;

        avatar.rotation.y = Math.sin(time * speed) * 0.06;
        avatar.rotation.x = Math.sin(time * 0.35) * 0.02;
        avatar.position.y = Math.sin(time * 1.2) * 0.03;
        avatar.scale.setScalar(pulse);

        // La luz frontal brilla más cuando Shir habla o escucha
        frontLight.intensity = state.isSpeaking ? 2.4 : (state.isListening ? 2.0 : 1.3);

        renderer.render(scene, camera);
    }

    function resize() {
        width = container.clientWidth;
        height = container.clientHeight;
        if (width <= 0 || height <= 0) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
    }

    // Observa cambios de tamaño cuando cambias entre Modo 3D y Modo Ondas
    const resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(container);

    animate();
}