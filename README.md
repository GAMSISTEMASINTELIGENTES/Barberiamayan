# Barbería · Sistema de sucursales

Aplicación web para una barbería con dos sucursales (Centro y Norte).

- **Encargados**: cada uno opera **solo su sucursal**. Registra clientes y cortes, lleva la caja, paga a los peluqueros y envía los WhatsApp de cumpleaños y recordatorios.
- **Dueño**: **solo supervisa**. Ve el rendimiento de ambas sucursales, compara entre ellas y revisa una bitácora con los cambios sensibles. No puede modificar nada.

**Arquitectura**
- **GitHub Pages** sirve la página.
- **Supabase** guarda los datos y maneja el login.
- Las reglas de acceso las aplica la base de datos. Aunque alguien manipule la página, un encargado no puede ver ni tocar la otra sucursal, y el dueño no puede modificar datos.

```
index.html          Página principal
styles.css          Estilos
config.js           ← Aquí van la URL y la llave de Supabase
js/api.js           Conexión a Supabase (o modo demostración si config.js está vacío)
js/app.js           Interfaz
supabase/01_esquema.sql   Tablas, reglas de acceso, bitácora, datos iniciales
supabase/02_usuarios.sql  Asigna el rol a cada usuario
```

---

## Instalación (una sola vez, unos 15 minutos)

### 1. Base de datos en Supabase
1. Entra a [supabase.com](https://supabase.com) y crea un proyecto nuevo, por ejemplo `barberia`. Región recomendada: la más cercana a México.
2. Ve a **SQL Editor → New query**, pega el contenido completo de `supabase/01_esquema.sql` y presiona **Run**.

### 1b. Actualizaciones (en orden, una sola vez cada una)
En el SQL Editor ejecuta también, en este orden:
- `supabase/03_lealtad.sql`: tarjeta de lealtad (5 cortes pagados, el 6º gratis) y aviso por WhatsApp.
- `supabase/04_agenda.sql`: agenda de citas, horarios y página pública para agendar.
- `supabase/05_licencia.sql`: control de vencimiento para la renta anual (si se vende, se deja sin fecha).

Supabase puede advertir que son "destructivos" porque reemplazan reglas internas. Son seguros: no borran datos y se pueden volver a correr.

### 2. Cierra el registro público
En **Authentication → Sign In / Providers**, desactiva **"Allow new users to sign up"**.
Así solo existen los usuarios que tú crees. Aun si alguien se registrara, no vería nada sin un rol asignado, pero es mejor cerrarlo.

### 3. Crea los usuarios
En **Authentication → Users → Add user → Create new user**, crea 3 usuarios con **"Auto Confirm User"** marcado:

| Usuario | Ejemplo de correo | Rol |
|---|---|---|
| Dueño | dueno@tubarberia.com | Solo supervisa ambas sucursales |
| Encargado Centro | centro@tubarberia.com | Opera Centro |
| Encargado Norte | norte@tubarberia.com | Opera Norte |

Los correos no tienen que existir de verdad. Solo funcionan como nombre de usuario.

### 4. Asigna los roles
Abre `supabase/02_usuarios.sql`, cambia los correos (y los nombres, si quieres) por los que usaste y ejecútalo en el **SQL Editor**. Al final debe mostrar 3 filas.

### 5. Conecta la página con Supabase
En **Project Settings → API** (o **Data API**) copia:
- **Project URL** → `supabaseUrl` en `config.js`
- La llave **anon / publishable** → `supabaseAnonKey` en `config.js`

> ⚠️ Nunca uses la llave **service_role / secret**. La llave *anon* sí puede estar pública en GitHub: lo que protege los datos son las reglas de acceso y las contraseñas.

### 6. Publica en GitHub Pages
1. Sube todos los archivos a un repositorio de GitHub. Puede ser privado si tu plan de GitHub permite Pages en repos privados; si no, público. Los datos **no** están en el repositorio.
2. En el repositorio: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
3. En uno o dos minutos la app queda en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

### 7. Primer uso (cada encargado)
1. Entrar con su correo y contraseña.
2. **Equipo y precios**: dar de alta a sus peluqueros (porcentaje o monto fijo por corte) y ajustar precios. Ya vienen 6 servicios de ejemplo.
3. **WhatsApp → Mensajes**: poner el nombre real del negocio y ajustar los textos si quieren.
4. Empezar a registrar clientes y cortes.

---

## Operación diaria

- **Registrar corte**: buscar al cliente, tocar "Lo mismo que la última vez" o armar la descripción con los botones rápidos, elegir forma de pago y guardar. La comisión la calcula el servidor con el esquema vigente del peluquero.
- **Corte de caja**: en *Cortes → Hoy* sale lo cobrado en efectivo, con tarjeta y por transferencia.
- **Pagos**: elegir el periodo, revisar, agregar adelantos, descuentos o bonos, marcar como pagado y copiar el recibo para el peluquero.
- **WhatsApp**: cada día aparecen los cumpleaños y los clientes con 21 días o más sin venir (configurable). El botón abre WhatsApp con el mensaje ya escrito y queda marcado como enviado.

## Agenda de citas

- **Encargado → Agenda**: vista del día por peluquero (o en lista, en el celular). Toca un espacio libre para apartar una cita, o una cita para confirmarla, moverla, cancelarla, marcar "No vino" o **"Llegó"**. "Llegó" abre el registro del corte ya lleno y, si es su primera visita, pide sus datos.
- **Clientes**: abren `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/#agendar-centro` (o `#agendar-norte`, o solo `#agendar` para elegir sucursal). Eligen servicio, peluquero o "el que esté libre", día y hora, y dejan nombre y WhatsApp. No necesitan cuenta.
- **Equipo y precios**: horario de cada sucursal, duración de cada servicio y días de descanso de cada peluquero. La página pública solo ofrece horarios que caben.
- **WhatsApp → 📅 Citas**: recordatorios de mañana (para confirmar) y avisos del mismo día. En los mensajes se puede usar `{agenda}` para incluir el enlace.
- **Seguridad**: la base de datos impide citas empalmadas con el mismo peluquero, aunque dos clientes intenten el mismo horario a la vez. La página pública solo ve horarios libres, nunca nombres ni teléfonos de otros clientes. Hay un máximo de 2 citas activas por teléfono y un tope diario de citas en línea por sucursal.

## Lo que ve el dueño

- Ingresos de hoy, la semana y el mes, la gráfica de 14 días y el comparativo entre sucursales contra el mes pasado.
- **Seguimiento de encargados**: cortes de hoy, clientes nuevos y si están enviando los WhatsApp.
- Cortes, pagos, clientes, equipo y precios, todo en modo consulta.
- **Bitácora**: cambios de comisiones y precios, pagos, adelantos y **cortes eliminados**, con quién y cuándo. Lo que hace un encargado no se puede borrar de la bitácora.

---

## Mantenimiento

- **Cambiar una contraseña**: Supabase → Authentication → Users → el usuario → *Reset password* o *Update user*.
- **Cambiar de encargado**: crea el usuario nuevo, asígnale el rol con `02_usuarios.sql` y elimina el anterior en Authentication → Users.
- **Inactividad**: en el plan gratuito, Supabase puede pausar un proyecto sin actividad por varios días. Con uso diario no pasa. Si se pausa, se reactiva desde el panel de Supabase.
- **Respaldos**: revisa qué incluye tu plan de Supabase (Project Settings → Database → Backups). Para datos de un negocio real conviene tener respaldos automáticos.
- **Agregar una tercera sucursal** (en el SQL Editor):
  ```sql
  insert into sucursales (id, nombre) values ('sur', 'Sur');
  insert into config (sucursal_id, negocio, plantilla_cumple, plantilla_recordatorio)
    select 'sur', negocio, plantilla_cumple, plantilla_recordatorio from config where sucursal_id = 'centro';
  insert into servicios (sucursal_id, nombre, precio, orden)
    select 'sur', nombre, precio, orden from servicios where sucursal_id = 'centro';
  ```
  Luego crea su usuario y asígnale `rol = 'encargado'`, `sucursal_id = 'sur'`.

## Licencia (renta anual)

La tabla `licencia` (Supabase → Table Editor) tiene una sola fila. Dueño y encargados no pueden verla ni cambiarla.

| Columna | Para qué |
|---|---|
| `vence` | Último día pagado. **Vacía = nunca vence** (compra). |
| `aviso_dias` | Días antes de vencer en que aparece el aviso (30). |
| `gracia_dias` | Días que sigue funcionando después de vencer (15). |
| `contacto` | Nombre que aparece en los avisos. |
| `telefono` | WhatsApp de soporte, 10 dígitos (opcional; agrega el botón "Renovar por WhatsApp"). |

- **Antes de vencer**: aviso amarillo para dueño y encargados (se puede ocultar por el día).
- **Vencido, dentro de la gracia**: aviso rojo, todo sigue funcionando.
- **Pasada la gracia**: pantalla de "Servicio suspendido"; la base de datos no deja ver ni guardar nada y la página de citas no acepta reservas. **No se borra nada** y los respaldos siguen funcionando.
- **Renovar**: cambia `vence` a la nueva fecha y guarda. El sistema se reactiva solo (o con "Ya se renovó, volver a intentar").

## Modo demostración

Si `config.js` está vacío, la app arranca con datos ficticios y botones para entrar como cada usuario. Sirve para enseñársela al cliente sin tocar datos reales. Los cambios que se hagan ahí se guardan solo en ese navegador.
