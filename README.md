# Cliente Web SPA — The World Machine (OneShot Edition // ES04)

[![Three.js](https://img.shields.io/badge/Three.js-r128-black?style=for-the-badge&logo=three.js&logoColor=white)](https://threejs.org/)
[![Chart.js](https://img.shields.io/badge/Chart.js-4.4.7-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white)](https://www.chartjs.org/)
[![Supabase Realtime](https://img.shields.io/badge/Realtime-Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Bootstrap 5](https://img.shields.io/badge/Bootstrap-5.3-7952B3?style=for-the-badge&logo=bootstrap&logoColor=white)](https://getbootstrap.com/)

Cliente web Single Page Application (SPA) responsive para la **Agenda de Contactos Inteligente (Evaluación Sumativa 4 — TI3041)**, conectado de punta a punta con la API REST de Django en Vercel (`https://ti3041-es03-agenda.vercel.app`) y desplegado públicamente en `https://ti3041-es03-cliente.vercel.app/`.

---

## 🌐 Enlaces Públicos y Credenciales de Prueba

- **Cliente Web SPA (Vercel):** `https://ti3041-es03-cliente.vercel.app/`
- **API Backend Django (Vercel):** `https://ti3041-es03-agenda.vercel.app/api/`
- **Repositorio Backend:** `https://github.com/ItsChrisPJ/ti3041-es03-agenda`
- **Video Explicativo (Google Drive, 6m 23s):** https://drive.google.com/file/d/1iSPbQsIw39-MYl3cPJpcmsUkjrCQ94da/view?usp=sharing
- **Credenciales de Evaluación:** Usuario `niko` | Contraseña `TheWorldMachine123!` (disponible también con botón **"Autocompletar"** en el modal de login).

---

## ✨ Características Avanzadas Integradas (ES04)

1. **Centro de Inteligencia Artificial (GroqCloud vía Backend Django):**
   - **Clasificación Individual por Contacto:** Botón **"Analizar IA"** en cada tarjeta (`POST /api/contactos/{id}/analizar-ia/`), mostrando categoría, prioridad, resumen, etiquetas y acción recomendada.
   - **Consulta Semántica (`The World Machine Oracle`):** Preguntas en lenguaje natural sobre contactos reales (`POST /api/ia/consultar/`), resaltando automáticamente los contactos recomendados tanto en tarjetas como en la escena 3D.
   - **Extractor desde Texto Libre:** Convierte firmas de correo o mensajes en un borrador validado (`POST /api/ia/extraer-contacto/`) listo para guardar vía CRUD.
   - **Historial IA & Manejo de Errores:** Spinners de carga, alertas claras ante errores `400`, `429` (límite de tasa) o `502/503/504`, sin almacenar jamás `GROQ_API_KEY` en el cliente.

2. **Datos en Tiempo Real y Presencia (`js/realtime.js` — Supabase Realtime):**
   - Se conecta únicamente tras autenticación JWT obteniendo la configuración segura desde `/api/realtime/config/`.
   - Muestra indicador vivo en el navbar (`Offline`, `Conectando`, `En Vivo`, `Reconectando`, `Polling Activo`) y contador de operadores conectados vía **Supabase Presence**.
   - Sincroniza automáticamente tarjetas, gráficos y ondas luminosas en 3D sin recargar la página cuando ocurre un evento en otra pestaña o sesión.
   - Incluye reconexión con *backoff* exponencial, botón de reconexión manual y fallback por polling autenticado.

3. **Constelación 3D y Gráficos Dinámicos (`js/three-scene.js` + `js/charts.js`):**
   - **Three.js 3D**: "El Sol de Niko" rodeado por nodos orbitales que representan **contactos reales de la API** (color por `categoria_ia`, tamaño/halo por `prioridad_ia`), con *raycasting* (tooltip al pasar el mouse y selección por clic), zoom con rueda del mouse, filtros por categoría y ondas expansivas en tiempo real.
   - **Chart.js 4.4.7**: Gráfico doughnut interactivo de Categorías IA (clic filtra el listado) y gráfico de barras de Proveedores y Prioridades con estados de carga y vacío.

---

## 🚀 Ejecución Local

```bash
git clone https://github.com/ItsChrisPJ/ti3041-es03-cliente.git
cd ti3041-es03-cliente
npx serve -l 3000
# O con Python: python -m http.server 3000
```
Luego abre `http://localhost:3000`. En entornos locales (`localhost` / `127.0.0.1`) el cliente apunta por defecto a `http://127.0.0.1:8000` (configurable desde el botón **API Host** en el navbar para alternar hacia Vercel).

---

## 📁 Estructura del Cliente

```text
ti3041-es03-cliente/
├── index.html          # SPA responsive con Constelación 3D, Chart.js, Centro IA y Telemetría
├── vercel.json         # Configuración de despliegue estático en Vercel
├── css/
│   └── style.css       # Tema OneShot + estilos de badges IA, pill Realtime y tooltips 3D
└── js/
    ├── api.js          # Cliente REST JWT (auto-refresh, caché offline y manejo HTTP 429/50x)
    ├── realtime.js     # Suscripción Supabase Realtime + Presence + backoff + polling fallback
    ├── three-scene.js  # Constelación 3D de contactos reales con raycasting y ondas en vivo
    ├── charts.js       # Gráficos dinámicos Chart.js 4.4.7 vinculados a /api/contactos/stats/
    └── app.js          # Controlador principal end-to-end
```

---

## 🤖 Declaración de Uso de IA Generativa

Se declara que se utilizó asistencia de IA generativa durante el desarrollo para acelerar la estructuración de componentes UI, módulos JavaScript y documentación. El estudiante Christopher Toloza (`ItsChrisPJ`) revisó, integró, desplegó y validó funcionalmente toda la aplicación end-to-end.
