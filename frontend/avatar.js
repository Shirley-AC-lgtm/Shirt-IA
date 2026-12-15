import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const canvas = document.getElementById("avatarCanvas");
const stage = document.getElementById("talkStage");

if (canvas && stage) {
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
    camera.position.set(0, 0, 6.2);

    const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    const avatarGroup = new THREE.Group();
    // Subimos ligeramente el grupo para dejar libre la zona inferior de las ondas
    avatarGroup.position.y = 0.28;
    scene.add(avatarGroup);

    // Anillos holográficos proporcionales al nuevo tamaño
    const ringGeo = new THREE.TorusGeometry(1.12, 0.01, 16, 100);
    const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45
    });
    const holoRing = new THREE.Mesh(ringGeo, ringMat);
    holoRing.rotation.x = Math.PI * 0.42;
    holoRing.position.y = 0.28;
    scene.add(holoRing);

    const innerRingGeo = new THREE.TorusGeometry(0.92, 0.007, 12, 80);
    const innerRingMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.35
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = Math.PI * 0.35;
    innerRing.position.y = 0.28;
    scene.add(innerRing);

    // Luces
    scene.add(new THREE.AmbientLight(0x818cf8, 1.0));

    const keyLight = new THREE.DirectionalLight(0x7dd3fc, 2.8);
    keyLight.position.set(-2.5, 2.5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc084fc, 2.4);
    rimLight.position.set(2.5, 1.5, -2);
    scene.add(rimLight);

    const frontLight = new THREE.PointLight(0xffffff, 1.6, 8);
    frontLight.position.set(0, 0.35, 3.5);
    scene.add(frontLight);

    // Cargar modelo GLB con escala reducida para que se vea completa con manos
    const loader = new GLTFLoader();

    loader.load(
        "../models/ShirtAI.glb",
        function (gltf) {
            const model = gltf.scene;

            const textureLoader = new THREE.TextureLoader();
            const shirTexture = textureLoader.load("../textures/ShirtAI_Texture.png");
            shirTexture.flipY = false;

            model.traverse((obj) => {
                if (obj.isMesh) {
                    obj.material.map = shirTexture;
                    obj.material.needsUpdate = true;
                }
            });

            const box = new THREE.Box3().setFromObject(model);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());

            model.position.sub(center);

            const maxDim = Math.max(size.x, size.y, size.z);
            const baseScale = 1.65 / (maxDim || 1);
            model.scale.setScalar(baseScale);

            avatarGroup.add(model);
        },
        undefined,
        function (err) {
            console.warn("Modelo 3D no cargado aún:", err);
        }
    );

    window.shirAvatarState = {
        active: false,
        isSpeaking: false,
        isListening: false,
        audioLevel: 0
    };

    const clock = new THREE.Clock();

    function resize() {
        const w = stage.clientWidth;
        const h = stage.clientHeight;
        if (w <= 0 || h <= 0) return;

        // En móvil alejamos un poco más la cámara para que quepan las manos y anillos
        camera.position.z = w < 760 ? 6.8 : 5.8;

        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
    }

    const observer = new ResizeObserver(() => resize());
    observer.observe(stage);
    resize();

    function animate() {
        requestAnimationFrame(animate);
        const st = window.shirAvatarState;
        if (!st || !st.active) return;

        const t = clock.getElapsedTime();
        const speed = st.isSpeaking ? 2.1 : (st.isListening ? 1.3 : 0.55);
        const pulse = st.isSpeaking ? (1 + st.audioLevel * 0.05) : (1 + Math.sin(t * 2) * 0.01);

        avatarGroup.rotation.y = Math.sin(t * speed) * 0.09;
        avatarGroup.rotation.x = Math.sin(t * 0.4) * 0.03;
        avatarGroup.position.y = 0.28 + Math.sin(t * 1.4) * 0.035;
        avatarGroup.scale.setScalar(pulse);

        holoRing.rotation.z = t * (st.isSpeaking ? 0.9 : 0.25);
        innerRing.rotation.z = -t * (st.isSpeaking ? 1.2 : 0.35);
        const ringScale = 1 + st.audioLevel * 0.12;
        holoRing.scale.setScalar(ringScale);
        innerRing.scale.setScalar(ringScale);

        frontLight.intensity = st.isSpeaking ? 2.8 : (st.isListening ? 2.2 : 1.5);

        renderer.render(scene, camera);
    }

    animate();
}