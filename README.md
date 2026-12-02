# Sonido Vivo — Frontend React (EA3)

Aplicación web SPA para la tienda de instrumentos musicales **Sonido Vivo**, desarrollada con **React 19**, **Vite 8**, **React-Bootstrap**, **React Router 7** y **Vitest + React Testing Library**, integrada con el backend Spring Boot mediante autenticación JWT y proxy `/api`.

---

## Requisitos Previos

- **Node.js** 22 LTS o superior
- **npm** 10+
- **Docker** (opcional, para despliegue en contenedor)

---

## Desarrollo Local

```bash
# 1. Instalar dependencias
npm ci

# 2. Iniciar servidor de desarrollo en http://localhost:5173
npm run dev
```

---

## Linter, Pruebas y Compilación

```bash
# Auditoría estática con oxlint
npm run lint

# Ejecutar suite de pruebas unitarias (Vitest)
npm run test:run

# Ejecutar pruebas con reporte de cobertura V8
npm run test:coverage

# Compilar bundle de producción en dist/
npm run build
```

---

## Proxy de API hacia el Backend

- **En desarrollo (`vite.config.js`):** todas las peticiones a `/api` se redirigen a `http://localhost:8080`.
- **En producción Docker (`nginx.conf`):** Nginx sirve el bundle estático en el puerto `5173` con fallback SPA y redirige `/api/` hacia `http://sonidovivo-backend:8080/api/`.

---

## Ejecución con Docker

```bash
# Construir imagen multi-stage (Node 22 Alpine -> Nginx Alpine)
docker build -t sonido-vivo-frontend .

# Ejecutar contenedor exponiendo el puerto 5173
docker run -d --name sonidovivo-frontend -p 5173:5173 sonido-vivo-frontend
```
