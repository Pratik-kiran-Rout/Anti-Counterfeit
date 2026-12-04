import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

const QrScanner = ({ passData }) => {
  const holderRef = useRef(null);
  const passRef = useRef(passData);
  const doneRef = useRef(false);
  const [msg, setMsg] = useState("Starting camera...");

  passRef.current = passData;

  const finish = (text) => {
    if (doneRef.current) return;
    doneRef.current = true;
    passRef.current(text.trim());
  };

  useEffect(() => {
    doneRef.current = false;

    // Fresh element per mount, safe with React StrictMode
    const el = document.createElement("div");
    el.id = "qr-cam-" + Math.random().toString(36).slice(2);
    holderRef.current.appendChild(el);

    const cam = new Html5Qrcode(el.id);
    const cfg = { fps: 10, qrbox: { width: 220, height: 220 } };
    const onSuccess = (text) => finish(text);
    const onMiss = () => {}; // No QR in this frame

    const started = cam
      .start({ facingMode: "environment" }, cfg, onSuccess, onMiss)
      .catch(() => cam.start({ facingMode: "user" }, cfg, onSuccess, onMiss))
      .then(() => setMsg("Hold QR inside the box"))
      .catch((err) => {
        console.error(err);
        setMsg("Camera not available. Allow camera permission or upload the QR image below.");
      });

    return () => {
      started
        .then(() => (cam.isScanning ? cam.stop() : null))
        .catch(() => {})
        .finally(() => el.remove());
    };
  }, []);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // Allow picking same file again
    if (!file) return;
    try {
      const reader = new Html5Qrcode("qr-file-reader");
      const text = await reader.scanFile(file, false);
      finish(text);
    } catch (err) {
      console.error(err);
      setMsg("No QR found in that image. Use the downloaded QR PNG.");
    }
  };

  return (
    <div style={{ width: "100%", textAlign: "center" }}>
      <div ref={holderRef} style={{ width: "100%", minHeight: 260 }} />
      <p>{msg}</p>
      <label style={{ display: "inline-block", margin: 8 }}>
        Or upload QR image:{" "}
        <input type="file" accept="image/*" onChange={onFile} />
      </label>
      <div id="qr-file-reader" style={{ display: "none" }} />
    </div>
  );
};

export default QrScanner;
