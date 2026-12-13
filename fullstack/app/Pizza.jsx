import { useEffect, useRef } from "react";
export default function Pizza({ extra, mushrooms }) {
  const canvas = useRef(null);
  useEffect(() => {
    let disposed = false,
      cleanup;
    import("three").then((T) => {
      if (disposed) return;
      let renderer;
      try {
        renderer = new T.WebGLRenderer({
          canvas: canvas.current,
          alpha: true,
          antialias: true,
        });
      } catch {
        return;
      }
      const scene = new T.Scene(),
        cam = new T.PerspectiveCamera(36, 2, 0.1, 50),
        pie = new T.Group();
      cam.position.set(0, 4, 3);
      cam.lookAt(0, 0, 0);
      scene.add(pie, new T.HemisphereLight(0xfff5ee, 0x704122, 2));
      const light = new T.DirectionalLight(0xffefcd, 3);
      light.position.set(-3, 6, 4);
      scene.add(light);
      function add(g, c, x, y, z) {
        let m = new T.Mesh(g, new T.MeshStandardMaterial({ color: c }));
        m.position.set(x, y, z);
        pie.add(m);
        return m;
      }
      function disk(r, h, y, c) {
        add(new T.CylinderGeometry(r, r, h, 64), c, 0, y, 0);
      }
      disk(1.45, 0.17, 0, 0xbb642a);
      disk(1.3, 0.05, 0.1, 0xc33516);
      add(
        new T.TorusGeometry(1.36, 0.1, 14, 64),
        0xe59b49,
        0,
        0.085,
        0,
      ).rotation.x = Math.PI / 2;
      for (let i = 0; i < 54; i++) {
        let a = i * 2.4,
          r = Math.sqrt(i / 54) * 1.17;
        let color = i % 3 ? 0xffebac : 0x3d7928;
        if (mushrooms && i % 4 === 0) color = 0x99633c;
        if (i > 33 && !extra) continue;
        if (i > 33)
          color =
            extra === "Extra cheese" ? 0xffda72 : i % 2 ? 0xec4522 : 0x78af32;
        const m = add(
          new T.SphereGeometry(0.15, 16, 10),
          color,
          r * Math.cos(a),
          0.14 + i * 0.001,
          r * Math.sin(a),
        );
        m.scale.set(i % 3 ? 1.2 : 0.56, 0.32, 1);
        m.rotation.y = a;
      }
      renderer.setSize(640, 320, false);
      const draw = () => renderer.render(scene, cam);
      draw();
      const el = canvas.current,
        rotate = (e) => {
          if (e.buttons) {
            pie.rotation.y += e.movementX * 0.025;
            draw();
          }
        };
      el.onpointermove = rotate;
      cleanup = () => {
        el.onpointermove = null;
        pie.children.forEach((m) => {
          m.geometry.dispose();
          m.material.dispose();
        });
        renderer.dispose();
      };
    });
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [extra, mushrooms]);
  return (
    <canvas
      ref={canvas}
      aria-label="3D pizza preview, drag to rotate"
      style={{ width: "100%", touchAction: "pan-y" }}
    />
  );
}
