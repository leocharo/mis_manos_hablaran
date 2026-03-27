import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";
import { getFirestore, collection, addDoc, query, where, getDocs, updateDoc, doc } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-storage.js";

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

// NOTIFICACIÓN DE ESTADO AL ENTRAR
onAuthStateChanged(auth, async(user) => {
    if (user) {
        const q = query(collection(db, "solicitudes_multimedia"), where("profesorId", "==", user.uid), where("leido", "==", false));
        const snap = await getDocs(q);
        snap.forEach(async(d) => {
            const data = d.data();
            if (data.estado !== "pendiente") {
                alert(`Tu material "${data.nombreArchivo}" ha sido: ${data.estado.toUpperCase()}`);
                await updateDoc(doc(db, "solicitudes_multimedia", d.id), { leido: true });
            }
        });
    }
});

// LÓGICA DE SUBIDA (BOTÓN)
// --- LÓGICA DE SUBIDA ACTUALIZADA (profesor_dashboard.js) ---
document.getElementById('upload-btn').addEventListener('click', async() => {
    const file = document.getElementById('file-input').files[0];
    if (!file) return alert("Selecciona un archivo");

    const status = document.getElementById('upload-status');
    status.textContent = "Subiendo a revisión...";

    try {
        // 1. Guardar inicialmente en la carpeta VIDEO_REVISION
        const storageRef = ref(storage, `video_revision/${Date.now()}_${file.name}`);
        await uploadBytes(storageRef, file);
        const url = await getDownloadURL(storageRef);

        // 2. Crear el registro en Firestore para el Admin
        await addDoc(collection(db, "solicitudes_multimedia"), {
            archivoURL: url,
            nombreArchivo: file.name,
            tipo: file.type,
            storagePath: storageRef.fullPath, // Guardamos la ruta para poder moverlo luego
            profesorId: auth.currentUser.uid,
            profesorNombre: auth.currentUser.email,
            estado: "pendiente",
            leido: false,
            fecha: new Date()
        });

        status.textContent = "✅ Enviado a revisión del Administrador";
    } catch (e) {
        console.error(e);
        status.textContent = "❌ Error al enviar el material";
    }
});
// Mostrar nombre del archivo seleccionado
document.getElementById('file-input').addEventListener('change', function() {
    const label = document.querySelector('.file-label-main');
    const sub = document.querySelector('.file-label-sub');
    if (this.files[0]) {
        label.innerHTML = `<span>${this.files[0].name}</span>`;
        sub.textContent = `${(this.files[0].size / 1024).toFixed(1)} KB — listo para enviar`;
    }
});

// Clases de estado
const origSet = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'textContent').set;
const statusEl = document.getElementById('upload-status');
const observer = new MutationObserver(() => {
    const t = statusEl.textContent;
    statusEl.className = t.includes('✅') ? 'success' : t.includes('❌') ? 'error' : '';
});
observer.observe(statusEl, { childList: true, characterData: true, subtree: true });