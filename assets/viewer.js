(() => {
    const root = document.querySelector('.sd-category-viewer');
    const frame = root.querySelector('.sd-cv-frame');
    const stage = root.querySelector('.sd-cv-stage');
    const surface = root.querySelector('.sd-cv-canvas');
    const toggle = root.querySelector('.sd-cv-try');
    const features = root.querySelector('.sd-cv-features');
    const note = root.querySelector('.sd-cv-note');
    const health = root.querySelector('.sd-cv-health');
    const distance = root.querySelector('.sd-cv-distance');
    const poster = surface.querySelector('.model-placeholder');
    const openIcon = toggle.querySelector('svg').outerHTML;
    const closeIcon = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    const T = window.robRun3D;
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
    const point = new T.Vector3();
    const layers = {};
    const joints = new Map();
    const bones = [
        ['Head','Neck','Spine','Pelvis'],
        ['LeftHand','LeftElbow','LeftShoulder','Neck','RightShoulder','RightElbow','RightHand'],
        ['LeftFoot','LeftKnee','LeftHip','Pelvis','RightHip','RightKnee','RightFoot'],
    ];
    let renderer, model, bounds, width, height, drag;
    let angle = 0;
    let open = false;
    let renderRequest = 0;

    const svgNS = 'http://www.w3.org/2000/svg';
    const overlay = document.createElementNS(svgNS, 'svg');
    overlay.classList.add('preview-drawing');
    overlay.setAttribute('aria-hidden','true');
    const box = document.createElementNS(svgNS,'rect');
    const skeleton = document.createElementNS(svgNS,'path');
    overlay.append(box,skeleton);
    surface.append(overlay);

    for (const name of ['box','skeleton','health','distance']) {
        const group = root.querySelector('.sd-cv-node-'+name);
        const button = group.querySelector('button');
        const input = group.querySelector('input');
        layers[name] = {button, input};
        button.addEventListener('click', () => {
            button.setAttribute('aria-checked', String(button.getAttribute('aria-checked') !== 'true'));
            drawLabels();
        });
        input.addEventListener('input', drawLabels);
        input.addEventListener('change', drawLabels);
    }

    function showLayer(target, name) {
        const {button, input} = layers[name];
        target.style.display = open && button.getAttribute('aria-checked') === 'true' ? '' : 'none';
        if (target instanceof SVGElement) target.setAttribute('stroke',input.value);
        else target.style.color = input.value;
    }

    function project(vector) {
        vector.project(camera);
        return [(vector.x+1)*width/2, (1-vector.y)*height/2];
    }

    function drawLabels() {
        showLayer(box,'box');
        showLayer(skeleton,'skeleton');
        showLayer(health,'health');
        showLayer(distance,'distance');
        if (!open) return;
        const center = project(point.set(0,0,0));
        const [right, top] = project(point.set(bounds.max.x,bounds.max.y,0));
        const [left, bottom] = project(point.set(bounds.min.x,bounds.min.y,0));
        const pad = 4;
        box.setAttribute('x',left-pad);
        box.setAttribute('y',top-pad);
        box.setAttribute('width',right-left+2*pad);
        box.setAttribute('height',bottom-top+2*pad);
        const lines = bones.map(chain => chain.map((name,i) => {
            const joint = joints.get(name);
            const [x,y] = project(joint.getWorldPosition(point));
            return (i === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
        }).join(' '));
        skeleton.setAttribute('d', lines.join(' '));
        health.style.left = (right+pad+8)+'px';
        health.style.top = (top-pad)+'px';
        health.style.height = (bottom-top+2*pad)+'px';
        distance.style.left = center[0]+'px';
        distance.style.top = (bottom+pad+9)+'px';
        const compact = window.innerWidth <= 1150;
        if (compact) frame.style.setProperty('--cv-controls-top',(bottom+52)+'px');
        frame.style.setProperty('--cv-actions-top',(bottom+(compact ? 208 : 55))+'px');
        if (!compact) {
            frame.style.setProperty('--cv-safe-left','9px');
            frame.style.setProperty('--cv-safe-right','9px');
        }
    }

    function render() {
        renderRequest = 0;
        if (!model || !renderer) return;
        const compact = open ? window.innerWidth <= 1150 : window.innerWidth <= 560;
        height = stage.clientHeight;
        if (height === 0) return;
        width = Math.max(stage.clientWidth, Math.round(height * 1.0172));
        const offset = open ? 0 : -Math.min(154.45,compact ? window.innerWidth*0.18 : height*0.30);
        surface.style.left = 'calc(50% + '+offset+'px)';
        surface.style.width = width+'px';
        if (renderer.domElement.clientWidth !== width || renderer.domElement.clientHeight !== height ||
            renderer.domElement.width !== Math.floor(width*renderer.getPixelRatio()) ||
            renderer.domElement.height !== Math.floor(height*renderer.getPixelRatio())) {
            renderer.setSize(width,height,false);
        }
        overlay.setAttribute('viewBox','0 0 '+width+' '+height);
        const portraitZoom = Math.max(0.94,Math.min(1.568,1.32+(window.innerWidth-390)*0.004));
        const projection = open ? (compact ? 0.752 : 0.399) : (compact ? portraitZoom : 1.568);
        const halfHeight = 1/projection;
        camera.top = halfHeight;
        camera.bottom = -halfHeight;
        camera.right = halfHeight*width/height;
        camera.left = -camera.right;
        camera.position.set(0, open ? (compact ? -0.156 : -0.34) : (compact ? 0.36 : 0.407), 6);
        camera.updateProjectionMatrix();
        model.rotation.y = angle*Math.PI/180;
        renderer.render(scene,camera);
        drawLabels();
    }

    function scheduleRender() {
        if (!renderRequest) renderRequest = requestAnimationFrame(render);
    }

    function rotate(next) {
        angle = ((next+180)%360+360)%360-180;
        stage.setAttribute('aria-valuenow',String(Math.round(angle)));
        stage.setAttribute('aria-valuetext',Math.round(angle)+' degrees');
        root.classList.add('has-discovered');
        scheduleRender();
    }
    stage.addEventListener('pointerdown', event => {
        if (!model || !event.isPrimary || event.button !== 0) return;
        drag = {id:event.pointerId, x:event.clientX, angle};
        stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener('pointermove', event => {
        if (event.pointerId === drag?.id) rotate(drag.angle+(event.clientX-drag.x)*0.55);
    });
    for (const action of ['pointerup','pointercancel','lostpointercapture']) {
        stage.addEventListener(action, () => { drag = null; });
    }
    stage.addEventListener('keydown', event => {
        if (!['ArrowLeft','ArrowRight','Home'].includes(event.key) || !model) return;
        event.preventDefault();
        rotate(event.key === 'Home' ? 0 : angle + (event.key === 'ArrowLeft' ? -10 : 10));
    });
    root.querySelector('.sd-cv-rotate button').addEventListener('click',() => rotate(0));
    toggle.addEventListener('click', () => {
        open = !open;
        root.classList.toggle('is-open',open);
        root.classList.toggle('is-esp',open);
        root.classList.add('has-discovered');
        features.hidden = !open;
        toggle.setAttribute('aria-expanded',String(open));
        toggle.innerHTML = (open ? closeIcon : openIcon)+(open ? 'Close ESP' : 'Try ESP');
        note.textContent = open ? 'Rob Run character preview' : '';
        scheduleRender();
    });

    function directional(position, rgb) {
        const light = new T.DirectionalLight(new T.Color(...rgb),1);
        light.position.set(...position);
        scene.add(light);
    }
    async function init() {
        toggle.disabled = true;
        renderer = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
        renderer.setClearColor(0x000000,0);
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;
        renderer.domElement.setAttribute('aria-hidden','true');
        directional([4,7,6],[2.6,2.287,2.3303]);
        directional([-5,1,3],[0.5664,0.1287,0.2682]);
        directional([-4,2,-3],[3.6,0.168,1.2481]);
        scene.add(new T.HemisphereLight(
            new T.Color(0.9462,0.7098,0.8063),
            new T.Color(0.0203,0.007,0.0175),1
        ));
        const gltf = await new T.GLTFLoader().parseAsync(window.robRunModel,'');
        delete window.robRunModel;
        model = gltf.scene;
        scene.add(model);
        bounds = new T.Box3().setFromObject(model);
        for (const name of new Set(bones.flat())) joints.set(name,model.getObjectByName(name));
        surface.prepend(renderer.domElement);
        new ResizeObserver(scheduleRender).observe(stage);
        window.addEventListener('resize',scheduleRender);
        render();
        poster.hidden = true;
        toggle.disabled = false;
    }
    init().catch(() => {
        root.classList.add('is-unavailable');
        toggle.disabled = true;
        toggle.textContent = '3D preview unavailable';
        stage.setAttribute('aria-disabled','true');
        stage.tabIndex = -1;
        root.querySelector('.sd-cv-rotate').hidden = true;
    });
})();
