# Cliente Web SPA - The World Machine (OneShot Edition) // ES03

[![Three.js](https://img.shields.io/badge/Three.js-r128-black?style=for-the-badge&logo=three.js&logoColor=white)](https://threejs.org/)
[![Bootstrap 5](https://img.shields.io/badge/Bootstrap-5.3-7952B3?style=for-the-badge&logo=bootstrap&logoColor=white)](https://getbootstrap.com/)
[![JWT](https://img.shields.io/badge/Auth-SimpleJWT-black?style=for-the-badge&logo=jsonwebtokens)](https://jwt.io/)

Cliente web responsivo Single Page Application (SPA) desarrollado con **HTML5**, **Modern JavaScript (ES6+)**, **Bootstrap 5** y gráficos 3D interactivos mediante **Three.js**, diseñado para consumir los servicios de la **API RESTful de Django (ES03)** con autenticación segura mediante **JSON Web Tokens (JWT)**.

El cliente está ambientado con la temática visual y narrativa del aclamado juego indie **OneShot** (*The World Machine*), combinando tonos crepusculares, fósforo bioluminiscente y el cálido resplandor del icónico **Sol de Niko**.

---

## 🎯 ¿Qué problema resuelve?

1. **Gestión Desacoplada de Contactos**: Proporciona una interfaz rica, intuitiva y moderna para interactuar con la agenda corporativa sin depender de las recargas completas de página de las vistas HTML tradicionales de Django.
2. **Consumo Seguro con JWT**: Implementa el estándar de la industria para autenticación stateless: obtiene tokens `access` y `refresh` desde `/api/token/`, inyectando el encabezado HTTP `Authorization: Bearer <token>` en todas las operaciones protegidas.
3. **Resiliencia y Persistencia Offline**: Permite visualizar y consultar la información previa de contactos incluso si la red se interrumpe temporalmente, gracias al sistema de caché local sincronizado con `localStorage`.
4. **Experiencia de Usuario Avanzada (UI/UX)**:
   - Visualización interactiva 3D con Three.js del **Sol de Niko** (con física de levitación, respuesta al ratón y destellos luminosos reactivos al CRUD).
   - Indicadores de carga tipo **Skeletons** con efecto shimmer y spinners para transiciones fluidas.
   - Sistema de notificaciones flotantes contextuales (**Toasts**).
   - Búsqueda en tiempo real con debouncing contra el backend.

---

## 🧩 ¿Cómo usa la API REST?

El cliente utiliza el módulo centralizado [`js/api.js`](file:///home/itschris/Proyectos/Trabajos/Programación%20Back%20End/ES03_Cliente/js/api.js) para comunicarse con el backend de Django:

| Acción en la UI | Endpoint de la API | Método HTTP | Encabezados / Parámetros |
| :--- | :--- | :---: | :--- |
| **Inicio de Sesión** | `/api/token/` | `POST` | `Content-Type: application/json`<br>Cuerpo: `username`, `password` |
| **Renovación de Sesión** | `/api/token/refresh/` | `POST` | Cuerpo: `refresh`<br>*(Se ejecuta automáticamente ante respuestas 401)* |
| **Listado y Búsqueda** | `/api/contactos/` | `GET` | `Authorization: Bearer <access_token>`<br>Query: `?search=<texto>` |
| **Creación** | `/api/contactos/` | `POST` | `Authorization: Bearer <access_token>`<br>JSON: `nombre`, `correo`, `telefono`, `direccion` |
| **Actualización** | `/api/contactos/{id}/` | `PUT` | `Authorization: Bearer <access_token>`<br>JSON con campos actualizados |
| **Eliminación** | `/api/contactos/{id}/` | `DELETE` | `Authorization: Bearer <access_token>` |
| **Estadísticas de Agenda** | `/api/contactos/stats/` | `GET` | `Authorization: Bearer <access_token>` |
| **Estado Público** | `/api/status/` | `GET` | Sin autenticación |

---

## 🚀 Instrucciones para Ejecutar el Cliente

### Prerrequisito
Asegúrate de tener el backend de Django en ejecución:
```bash
cd ../ES03_Agenda
source venv/bin/activate
python manage.py runserver 127.0.0.1:8000
```

### Opción 1: Servir con Python (Recomendado)
Abre una terminal en la carpeta `ES03_Cliente`:
```bash
cd ES03_Cliente
python3 -m http.server 3000
```
Luego abre tu navegador en: **`http://localhost:3000`**

### Opción 2: Servir con Node.js / npx
```bash
npx serve -l 3000
```

### Opción 3: Abrir directamente el archivo HTML
Puedes abrir directamente el archivo `index.html` en Google Chrome o Firefox haciendo doble clic en él o ejecutando:
```bash
xdg-open index.html  # En Linux
# open index.html    # En macOS
# start index.html   # En Windows
```

---

## 🔑 Credenciales de Prueba Rápida

Dentro del modal de inicio de sesión puedes hacer clic en el botón **"Autocompletar"** o usar manualmente:
- **Usuario:** `niko`
- **Contraseña:** `TheWorldMachine123!`

---

## 🌟 Características de la Integración 3D (Three.js)

En la sección superior se renderiza un modelo 3D procedural del **Sol / Foco de OneShot**:
- **Geometría**: Bulbo de cristal esférico semitransparente con filamento de tungsteno incandescente y base metálica de latón.
- **Partículas Ambientales**: Nube de chispas y luciérnagas flotantes que orbitan suavemente en el espacio 3D.
- **Interacción**:
  - **Rotación**: Arrastra con el cursor para inspeccionar el modelo en 360 grados.
  - **Parallax**: Se orienta suavemente siguiendo la posición del puntero del ratón.
  - **Destellos Reactivos**:
    - Al autenticarse: Destello Cyan.
    - Al crear un contacto: Destello Verde Esmeralda.
    - Al actualizar o inspeccionar: Destello Amarillo Cálido.
    - Al eliminar: Destello Rojo de Alerta.

---

## 📁 Estructura del Repositorio del Cliente

```
ES03_Cliente/
├── index.html         # Interfaz de usuario SPA con modales y vistas
├── css/
│   └── style.css      # Estilos personalizados, paleta OneShot, skeletons y glows
├── js/
│   ├── api.js         # Capa de consumo API, SimpleJWT y caché offline
│   ├── three-scene.js # Renderizador de escena 3D con Three.js
│   └── app.js         # Controlador de eventos, validaciones y renderizado DOM
└── README.md          # Documentación detallada del cliente
```
