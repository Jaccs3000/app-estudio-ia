# Cuestionario

Aplicacion web local para estudiar temas mediante cuestionarios generados con OpenAI.

## Ruta

```text
C:\asistentedev\projects\cuestionario-app\source
```

## Configuracion

Editar `.env`:

```env
DATABASE_URL="file:./dev.db"
OPENAI_API_KEY="tu_api_key"
OPENAI_MODEL="gpt-4o-mini"
ADMIN_PASSWORD="admin123"
APP_URL="http://localhost:3000"
```

## Comandos

```bash
npm install
npm run setup
npm run dev
```

Abrir:

```text
http://localhost:3000
```

## Usuarios Iniciales

- Administrador
- Usuario

El admin usa la contrasena definida en `.env` para cambiar tipos de preguntas.

## Funcionalidades Implementadas

- Web local con Next.js.
- UI modo black con opcion modo normal.
- Perfiles tipo familiar.
- SQLite con Prisma Client.
- Seed inicial.
- Parametros globales.
- Tipos de pregunta habilitables.
- Carga de PDF, DOCX y TXT.
- Copia de documentos a `storage/documents`.
- Extraccion de texto de documentos.
- Generacion de preguntas con OpenAI.
- Segunda revision de calidad con OpenAI.
- Preguntas `single`, `multi`, `boolean`, `fill`.
- Calificacion inmediata para `single` y `boolean`.
- Boton validar para `multi` y `fill`.
- Puntaje parcial para `multi`.
- Explicacion despues de calificar.
- Resultado 0 a 5.
- Reintento de fallidas en memoria.
- Historial reciente.
- Grafico de barras de ultimos cuestionarios.

## Sobre Imagenes y Texto Complejo

La arquitectura incluye contenido multimedia en el schema de preguntas y reglas para rechazar imagenes que revelen la respuesta.

La version actual extrae texto de PDF, DOCX y TXT. El siguiente endurecimiento recomendado es ampliar el extractor para capturar imagenes embebidas en PDF/DOCX y enviarlas a OpenAI Vision por bloques. Esa parte requiere pruebas reales con documentos de ejemplo porque cada PDF/DOCX puede representar imagenes de forma distinta.

