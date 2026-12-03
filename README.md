# Radio Jugoseo — Frontend

Aplicación web académica de una radio online, desarrollada para Desarrollo Fullstack II. Integra el catálogo de programas, noticias, audio en streaming, tienda y gestión de cuentas y pedidos mediante un API Gateway. La transmisión administrativa simula el estado de una emisión; el audio procede de un proveedor externo. El contacto y el pago son simulados, sin procesamiento bancario.

## Repositorios y arquitectura

| Componente | Puerto | Repositorio |
|---|---:|---|
| React + Vite | 5173 | [Frontend](https://github.com/RadioJugoseo-Proyecto/RadioJugoseo-Frontend) |
| Spring Cloud Gateway MVC | 8080 | [API Gateway](https://github.com/RadioJugoseo-Proyecto/RadioJugoseo-API-Gateway) |
| Usuarios y Roles | 8081 | [Usuarios](https://github.com/RadioJugoseo-Proyecto/microservicio-usuarios) |
| Programas y Transmisiones | 8082 | [Programas](https://github.com/RadioJugoseo-Proyecto/MicroServicio-Programas) |
| Tienda | 8083 | [Tienda](https://github.com/RadioJugoseo-Proyecto/microservicio-tienda) |

React → Gateway → microservicios Spring Boot → bases MySQL independientes. La comunicación REST utiliza JSON y JWT Bearer. Los servicios verifican permisos; la interfaz restringe las rutas según el rol. La sesión API se conserva en `sessionStorage` durante la recarga de página. No existe un acceso alternativo mediante cuentas de demostración locales.

## Instalación y ejecución

Requisitos: Node.js compatible con las versiones instaladas de Vite y Vitest, npm, Java 17 y MySQL 8.4 para el backend. Consultar las instrucciones de los cuatro repositorios backend antes de iniciar el frontend. No incluir credenciales reales ni datos de usuarios en el código o archivos de entrega.

1. Configurar las tres bases de datos siguiendo los README respectivos.
2. Arrancar Usuarios, Programas y Tienda con sus credenciales locales y una clave JWT compartida.
3. Arrancar el Gateway en el puerto 8080.
4. Desde la raíz del frontend:

```powershell
npm.cmd ci
npm.cmd run dev
```

Abrir http://localhost:5173. Si se necesita otro Gateway, definir `VITE_API_URL` antes de iniciar Vite; el valor predeterminado es `http://localhost:8080`. Los orígenes de desarrollo permitidos por el Gateway son localhost y 127.0.0.1 en el puerto 5173.

## Roles y funcionalidades

- Cliente: registro, login, navegación, audio, programas, noticias, carrito, confirmación de pedido, historial y cancelación según estado.
- Locutor: funcionalidades generales y gestión editorial/emisión de programas asignados.
- Administrador: gestión de cuentas, programas, catálogo y pedidos; acceso al panel de locutor.

El alta pública crea clientes. Para una instalación nueva, consultar el procedimiento de inicialización de la primera cuenta administrativa en el README de Usuarios. Los locutores y administradores se gestionan desde el panel. Los pedidos y sus detalles se guardan en MySQL; la confirmación comprueba precios, cantidades y disponibilidad de stock, y las cancelaciones permitidas restituyen stock. Noticias y destacados utilizan contenido estático.

## Estructura

`src/components`: vistas, formularios y paneles. `src/services`: clientes REST. `src/data`: contenido estático, roles y sesión. `src/hooks`: estado de emisión. `src/utils`: validaciones y formato. `src/styles.css`: estilos externos personalizados, complementados por Bootstrap. `src/tests`: pruebas automatizadas. `public/img`: imágenes del sitio.

## Testing y compilación

```powershell
npm.cmd run test
npm.cmd run test:coverage
npm.cmd run build
```

Vitest, React Testing Library, jsdom y cobertura V8. Reporte: `coverage/index.html` y `coverage/coverage-summary.json`. La suite incluye pruebas unitarias, DOM, navegación y servicios HTTP simulados; la regresión manual contra MySQL y los servicios reales complementa la suite.

Última ejecución validada (03-12-2026): 318 pruebas aprobadas en 37 archivos; 91,90 % sentencias, 86,55 % ramas, 95,54 % funciones y 93,06 % líneas. Compilación correcta. La regresión final verificó escritorio, tablet y móvil, los tres roles, audio, pedidos y emisiones. No se incorporó video embebido según el alcance académico acordado; Vitest es la herramienta de testing implementada.
