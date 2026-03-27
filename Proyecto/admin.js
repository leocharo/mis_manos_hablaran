import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getFirestore, collection, getDocs, doc, getDoc, deleteDoc, addDoc, query, where, updateDoc } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-firestore.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";

var emailjs = window.emailjs;
var firebaseConfig = {
    apiKey: "AIzaSyC7zx9CreT58V1AWTq7pMoS_ps65mXf-9Y",
    authDomain: "mis-manos-hablaran-44e17.firebaseapp.com",
    projectId: "mis-manos-hablaran-44e17",
    storageBucket: "mis-manos-hablaran-44e17.firebasestorage.app",
    messagingSenderId: "637462888639",
    appId: "1:637462888639:web:c4070137237c211dbd460a"
};

var app = initializeApp(firebaseConfig);
var db = getFirestore(app);
var auth = getAuth(app);

if (emailjs) emailjs.init("Au9kUY26dgMboudTk");

var cachedUsers = {};
var currentUserIdToDelete = null;
var selectedUserEmail = "";
var selectedUserName = "";

// Auth check
onAuthStateChanged(auth, async function(user) {
    var loadingEl = document.getElementById('auth-loading');
    var contentEl = document.getElementById('dashboard-content');
    if (!user) { window.location.href = "index.html"; return; }
    try {
        var userDoc = await getDoc(doc(db, "perfiles", user.uid));
        if (userDoc.exists() && userDoc.data().rol === "admin") {
            if (loadingEl) loadingEl.style.display = 'none';
            if (contentEl) contentEl.style.display = 'flex';
            loadAdminData();
        } else { window.location.href = "index.html"; }
    } catch (error) { window.location.href = "index.html"; }
});

// Load Users
async function loadAdminData() {
    var listBody = document.getElementById('users-list');
    if (!listBody) return;
    try {
        var querySnapshot = await getDocs(collection(db, "perfiles"));
        listBody.innerHTML = '';
        var stats = { total: 0, levelsSum: 0, finished: 0 };
        querySnapshot.forEach(function(docSnap) {
            var user = docSnap.data();
            if (user.rol === 'admin') return;
            var id = docSnap.id;
            cachedUsers[id] = user;
            var nivel = user.nivel4_completado ? 4 : (user.nivel3_completado ? 3 : (user.nivel2_completado ? 2 : 1));
            stats.total++;
            stats.levelsSum += nivel;
            if (user.nivel4_completado) stats.finished++;

            var row = document.createElement('tr');
            row.innerHTML = `<td><strong>${user.username || "Estudiante"}</strong></td>
                <td>${user.email || ""}</td>
                <td><span class="badge">Nivel ${nivel}</span></td>
                <td>
                    <button class="btn btn-view" onclick="verDetalles('${id}')">Vista</button>
                    <button class="btn btn-refresh" style="background:#f0fdf4; color:#16a34a;" onclick="abrirAviso('${id}')">Aviso</button>
                    <button class="btn btn-danger" onclick="confirmarEliminar('${id}')">Eliminar</button>
                </td>`;
            listBody.appendChild(row);
        });
        document.getElementById('stat-total-users').textContent = stats.total;
        document.getElementById('stat-avg-level').textContent = stats.total > 0 ? (stats.levelsSum / stats.total).toFixed(1) : "0";
        document.getElementById('stat-completed').textContent = stats.finished;
    } catch (e) { console.error(e); }
}

// NAVEGACIÓN ENTRE PESTAÑAS
const btnNavUsuarios = document.getElementById('btn-nav-usuarios');
const btnNavPublicaciones = document.getElementById('btn-nav-publicaciones');
const sectionUsuarios = document.getElementById('section-usuarios');
const sectionPublicaciones = document.getElementById('section-publicaciones');

if (btnNavPublicaciones) {
    btnNavPublicaciones.addEventListener('click', () => {
        sectionUsuarios.style.display = 'none';
        sectionPublicaciones.style.display = 'block';
        btnNavPublicaciones.classList.add('active');
        btnNavUsuarios.classList.remove('active');
        cargarRevisionesMuro();
    });
}

if (btnNavUsuarios) {
    btnNavUsuarios.addEventListener('click', () => {
        sectionUsuarios.style.display = 'block';
        sectionPublicaciones.style.display = 'none';
        btnNavUsuarios.classList.add('active');
        btnNavPublicaciones.classList.remove('active');
    });
}

// CARGAR PUBLICACIONES PENDIENTES
window.cargarRevisionesMuro = async() => {
        const tabla = document.getElementById('lista-revision-muro');
        if (!tabla) return;
        tabla.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px;">Cargando...</td></tr>';

        try {
            const q = query(collection(db, "solicitudes_multimedia"), where("estado", "==", "pendiente"));
            const snap = await getDocs(q);
            tabla.innerHTML = '';

            if (snap.empty) {
                tabla.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px;">No hay pendientes.</td></tr>';
                return;
            }

            snap.forEach((docSnap) => {
                        const d = docSnap.data();
                        const id = docSnap.id;
                        const row = document.createElement('tr');
                        row.innerHTML = `
                <td><strong>${d.profesorNombre || 'Profesor'}</strong></td>
                <td><p>${d.texto || ''}</p>${d.archivoURL ? `<a href="${d.archivoURL}" target="_blank" style="color:blue; font-size:12px;">Ver adjunto</a>` : ''}</td>
                <td><span class="badge">${d.tipo || 'Post'}</span></td>
                <td>
                    <button class="btn" style="background:#22c55e; color:white;" onclick="aprobarPost('${id}')">Aprobar</button>
                    <button class="btn" style="background:#ef4444; color:white;" onclick="rechazarPost('${id}')">X</button>
                </td>`;
            tabla.appendChild(row);
        });
    } catch (e) { tabla.innerHTML = '<tr><td colspan="4" style="color:red;">Error.</td></tr>'; }
};

// ACCIONES DE MODERACIÓN
window.aprobarPost = async (id) => {
    await updateDoc(doc(db, "solicitudes_multimedia", id), { estado: "aceptado", fechaAprobacion: new Date() });
    alert("Publicación aprobada.");
    cargarRevisionesMuro();
};

window.rechazarPost = async (id) => {
    if (confirm("¿Eliminar solicitud?")) {
        await deleteDoc(doc(db, "solicitudes_multimedia", id));
        cargarRevisionesMuro();
    }
};

// Global Modals Logic
window.closeModals = function() { document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active')); };
window.verDetalles = function(id) { /* tu logica de detalles */ document.getElementById('view-modal').classList.add('active'); };
window.confirmarEliminar = function(id) { currentUserIdToDelete = id; document.getElementById('delete-modal').classList.add('active'); };

// Logout
document.getElementById('logout-btn').onclick = async () => { if(confirm("¿Cerrar?")) { await signOut(auth); window.location.href="index.html"; }};