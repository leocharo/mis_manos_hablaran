import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";
import {
    getFirestore,
    collection,
    addDoc,
    query,
    where,
    getDocs,
    updateDoc,
    doc,
    orderBy
} from "https://www.gstatic.com/firebasejs/12.4.0/firebase-firestore.js";
import {
    getStorage,
    ref,
    uploadBytesResumable,
    getDownloadURL
} from "https://www.gstatic.com/firebasejs/12.4.0/firebase-storage.js";

const firebaseConfig = {
    apiKey: "AIzaSyC7zx9CreT58V1AWTq7pMoS_ps65mXf-9Y",
    authDomain: "mis-manos-hablaran-44e17.firebaseapp.com",
    projectId: "mis-manos-hablaran-44e17",
    storageBucket: "mis-manos-hablaran-44e17.firebasestorage.app",
    messagingSenderId: "637462888639",
    appId: "1:637462888639:web:c4070137237c211dbd460a"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// ── HELPERS ──────────────────────────────────────────────────────────
function setStatus(elId, msg, type = '') {
    const el = document.getElementById(elId);
    if (!el) return;
    el.textContent = msg;
    el.className = 'status-pill ' + type;
}

function setProgress(wrapId, fillId, pct) {
    const wrap = document.getElementById(wrapId);
    const fill = document.getElementById(fillId);
    if (!wrap || !fill) return;
    if (pct < 0) { wrap.style.display = 'none'; return; }
    wrap.style.display = 'block';
    fill.style.width = pct + '%';
}

function uploadWithProgress(storageRef, file, wrapId, fillId) {
    return new Promise((resolve, reject) => {
        const task = uploadBytesResumable(storageRef, file);
        task.on('state_changed',
            snap => {
                const pct = Math.round(snap.bytesTransferred / snap.totalBytes * 100);
                setProgress(wrapId, fillId, pct);
            },
            reject,
            async() => {
                const url = await getDownloadURL(task.snapshot.ref);
                resolve({ url, path: storageRef.fullPath });
            }
        );
    });
}

// ── AUTH + NOTIFICACIONES ────────────────────────────────────────────
onAuthStateChanged(auth, async(user) => {
    if (!user) return;

    // Notificar al profesor sobre cambios de estado de sus solicitudes
    const q = query(
        collection(db, "solicitudes_multimedia"),
        where("profesorId", "==", user.uid),
        where("leido", "==", false)
    );
    const snap = await getDocs(q);
    snap.forEach(async(d) => {
        const data = d.data();
        if (data.estado !== "pendiente") {
            const emoji = data.estado === "aceptado" ? "✅" : "❌";
            alert(`${emoji} Tu publicación "${data.nombreArchivo}" fue: ${data.estado.toUpperCase()}`);
            await updateDoc(doc(db, "solicitudes_multimedia", d.id), { leido: true });
        }
    });

    // Cargar historial cuando se vea ese tab
    cargarHistorial(user.uid);
});

// ── PUBLICAR EN MURO ─────────────────────────────────────────────────
document.getElementById('btn-publicar').addEventListener('click', async() => {
    const user = auth.currentUser;
    if (!user) return alert("Debes iniciar sesión.");

    const texto = document.getElementById('post-text').value.trim();
    const imagenFile = document.getElementById('post-image').files[0];

    if (!texto && !imagenFile) {
        return alert("Escribe algo o selecciona una imagen.");
    }

    const btn = document.getElementById('btn-publicar');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Enviando...';
    setStatus('post-status', 'Procesando publicación...', 'loading');

    try {
        let imageUrl = null;
        let storagePath = null;

        if (imagenFile) {
            const storageRef = ref(storage, `muro_revision/${Date.now()}_${imagenFile.name}`);
            setProgress('post-progress', 'post-progress-fill', 0);
            const result = await uploadWithProgress(storageRef, imagenFile, 'post-progress', 'post-progress-fill');
            imageUrl = result.url;
            storagePath = result.path;
        }

        await addDoc(collection(db, "solicitudes_multimedia"), {
            profesorId: user.uid,
            profesorNombre: user.displayName || user.email,
            texto: texto,
            archivoURL: imageUrl,
            nombreArchivo: imagenFile ? imagenFile.name : "Publicación de texto",
            tipo: imagenFile ? 'image/post' : 'text/only',
            estado: "pendiente",
            leido: false,
            fecha: new Date(),
            storagePath: storagePath
        });

        setStatus('post-status', '✅ Enviado. El admin lo revisará pronto.', 'success');
        setProgress('post-progress', 'post-progress-fill', -1);

        // Limpiar formulario
        document.getElementById('post-text').value = '';
        document.getElementById('post-image').value = '';
        document.getElementById('image-label').textContent = 'Añadir imagen (opcional)';
        const zone = document.getElementById('img-zone');
        zone.style.borderColor = '';
        zone.style.color = '';

        // Refrescar historial
        cargarHistorial(user.uid);

    } catch (error) {
        console.error(error);
        setStatus('post-status', '❌ Error al enviar la publicación.', 'error');
        setProgress('post-progress', 'post-progress-fill', -1);
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Enviar a Revisión';
    }
});

// ── SUBIR VIDEO ───────────────────────────────────────────────────────
document.getElementById('upload-btn').addEventListener('click', async() => {
    const user = auth.currentUser;
    if (!user) return alert("Debes iniciar sesión.");

    const file = document.getElementById('file-input').files[0];
    if (!file) return alert("Selecciona un archivo de video.");

    const btn = document.getElementById('upload-btn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Subiendo...';
    setStatus('upload-status', 'Subiendo video a revisión...', 'loading');
    setProgress('video-progress', 'video-progress-fill', 0);

    try {
        const storageRef = ref(storage, `video_revision/${Date.now()}_${file.name}`);
        const { url, path } = await uploadWithProgress(storageRef, file, 'video-progress', 'video-progress-fill');

        await addDoc(collection(db, "solicitudes_multimedia"), {
            archivoURL: url,
            nombreArchivo: file.name,
            tipo: file.type,
            storagePath: path,
            profesorId: user.uid,
            profesorNombre: user.displayName || user.email,
            texto: '',
            estado: "pendiente",
            leido: false,
            fecha: new Date()
        });

        setStatus('upload-status', '✅ Video enviado a revisión del administrador.', 'success');
        setProgress('video-progress', 'video-progress-fill', -1);

        document.getElementById('file-input').value = '';
        document.getElementById('upload-filename').classList.remove('show');

        cargarHistorial(user.uid);

    } catch (error) {
        console.error(error);
        setStatus('upload-status', '❌ Error al subir el video.', 'error');
        setProgress('video-progress', 'video-progress-fill', -1);
    } finally {
        btn.disabled = false;
        btn.innerHTML = '📤 Enviar a Revisión';
    }
});

// ── HISTORIAL ─────────────────────────────────────────────────────────
async function cargarHistorial(uid) {
    const container = document.getElementById('historial-list');
    if (!container) return;
    container.innerHTML = '<div class="empty-state"><div class="empty-icon">⏳</div><p>Cargando...</p></div>';

    try {
        const q = query(
            collection(db, "solicitudes_multimedia"),
            where("profesorId", "==", uid),
            orderBy("fecha", "desc")
        );
        const snap = await getDocs(q);

        if (snap.empty) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📭</div>
                    <p>Aún no has enviado ninguna publicación.</p>
                </div>`;
            return;
        }

        container.innerHTML = '';
        snap.forEach((d) => {
            const data = d.data();
            const fechaRaw = data.fecha && data.fecha.toDate ? data.fecha.toDate() : null;
            const fecha = fechaRaw ? fechaRaw.toLocaleDateString('es-MX', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
            }) : 'Sin fecha';

            var chipClass;
            if (data.estado === 'aceptado') { chipClass = 'chip-accepted'; } else if (data.estado === 'pendiente') { chipClass = 'chip-pending'; } else { chipClass = 'chip-rejected'; }

            var chipLabel;
            if (data.estado === 'aceptado') { chipLabel = 'Publicado'; } else if (data.estado === 'pendiente') { chipLabel = 'En revision'; } else { chipLabel = 'Rechazado'; }

            var icon;
            if (data.tipo === 'text/only') { icon = 'Texto'; } else if (data.tipo && data.tipo.indexOf('image') === 0) { icon = 'Imagen'; } else { icon = 'Video'; }

            var textoPreview;
            if (data.texto && data.texto.length > 0) {
                textoPreview = data.texto.length > 60 ? data.texto.substring(0, 60) + '...' : data.texto;
            } else {
                textoPreview = data.nombreArchivo || 'Sin descripcion';
            }

            const item = document.createElement('div');
            item.className = 'history-item';
            item.innerHTML =
                '<div class="history-avatar">' + icon + '</div>' +
                '<div class="history-body">' +
                '<div class="history-text">' + textoPreview + '</div>' +
                '<div class="history-meta">' +
                fecha + ' &nbsp;&middot;&nbsp;' +
                '<span class="chip ' + chipClass + '">' + chipLabel + '</span>' +
                '</div>' +
                '</div>';
            container.appendChild(item);
        });
    } catch (e) {
        console.error(e);
        container.innerHTML = '<div class="empty-state"><p style="color:var(--red)">Error al cargar el historial.</p></div>';
    }
}