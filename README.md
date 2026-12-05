
<div align="center">

  <img src="https://github.com/user-attachments/assets/6a71915d-c543-4c64-80f3-f32e8bbf1884" alt="SIGCMI Logo" width="248" />

  # SIGCMI

  ### Medical Appointment Management System

  A full-stack web application for managing medical appointments, patients, healthcare professionals, schedules, and clinical records.

  <br>

  ![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
  ![Express](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)
  ![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
  ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
  ![Sequelize](https://img.shields.io/badge/Sequelize-52B0E7?style=for-the-badge&logo=sequelize&logoColor=white)
  ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
  ![Pug](https://img.shields.io/badge/Pug-A86454?style=for-the-badge&logo=pug&logoColor=white)
  ![Jest](https://img.shields.io/badge/Jest-C21325?style=for-the-badge&logo=jest&logoColor=white)

  <br>

  ![Version](https://img.shields.io/badge/Version-1.0.0-blue)
  ![Issues](https://img.shields.io/github/issues/ADSO001/ADSO_3231252_001)
  ![Contributors](https://img.shields.io/github/contributors/ADSO001/ADSO_3231252_001)
  ![Last Commit](https://img.shields.io/github/last-commit/ADSO001/ADSO_3231252_001/PUG_TRANSFER)
  ![Repository Size](https://img.shields.io/github/repo-size/ADSO001/ADSO_3231252_001)
  ![Pull Requests](https://img.shields.io/github/issues-pr/ADSO001/ADSO_3231252_001)

  <br>

  [Source Code](https://github.com/ADSO001/ADSO_3231252_001/tree/PUG_TRANSFER) ·
  [Wiki](https://github.com/ADSO001/ADSO_3231252_001/wiki) ·
  [Issues](https://github.com/ADSO001/ADSO_3231252_001/issues) ·
  [Pull Requests](https://github.com/ADSO001/ADSO_3231252_001/pulls) ·
  [Branches](https://github.com/ADSO001/ADSO_3231252_001/branches)

</div>

---

## 📖 About the Project

**SIGCMI** is a web application developed to centralize the management of medical appointments, patients, healthcare professionals, medical schedules, and clinical records.

The system provides dedicated interfaces for patients, physicians, administrators, and super administrators, allowing users to perform operations according to their assigned roles and permissions.

SIGCMI uses Node.js and Express for backend development, Pug for server-side rendering, PostgreSQL for data persistence, and Sequelize for database management.

This project is developed as part of the Software Analysis and Development training program at SENA.

| Information | Details |
|---|---|
| Project | SIGCMI |
| Institution | SENA |
| Training Program | Software Analysis and Development |
| Group | ADSO 3231252 |
| Application Type | Full-Stack Web Application |
| Architecture | MVC |
| Main Language | JavaScript |
| Database | PostgreSQL |
| Implementation Branch | `PUG_TRANSFER` |
| Package Version | 1.0.0 |

---

## 📑 Table of Contents

- [Features](#-features)
- [User Roles](#-user-roles)
- [Technology Stack](#-technology-stack)
- [System Architecture](#-system-architecture)
- [Project Structure](#-project-structure)
- [Database](#-database)
- [Installation](#-installation)
- [Environment Variables](#-environment-variables)
- [Available Scripts](#-available-scripts)
- [Demo Data](#-demo-data)
- [Application Routes](#-application-routes)
- [Security](#-security)
- [Testing](#-testing)
- [Customization](#-customization)
- [User Stories](#-user-stories)
- [Repository Branches](#-repository-branches)
- [Project Wiki](#-project-wiki)
- [Contributors](#-contributors)
- [License](#-license)

---

## 🚀 Features

### Authentication and Account Management

- Patient registration.
- Physician registration.
- User login and logout.
- Email account confirmation.
- Password recovery.
- JWT-based authentication.
- Password strength indicator.
- Partial email address masking.
- Account status validation.
- Contact information management.
- Physician account verification.

### Medical Appointment Management

- Medical appointment requests.
- Physician availability consultation.
- Medical schedule management.
- Appointment confirmation and rejection.
- Appointment cancellation.
- Appointment rescheduling.
- Upcoming appointment visualization.
- Previous appointment consultation.
- Appointment status tracking.
- Automated WhatsApp reminders.

### Clinical Record Management

- Clinical record creation.
- Medical diagnosis registration.
- ICD-10 code registration.
- Treatment information.
- Mandatory handwritten physician signature.
- Clinical record consultation.
- Clinical record export to PDF.
- Archived clinical record consultation.
- Preservation of clinical records associated with deleted accounts.

### Administration

- Administrative dashboard.
- Patient management.
- Physician management.
- Physician approval and rejection.
- Medical schedule consultation.
- Appointment management.
- Medical specialty-related views.
- Account activation and deactivation.
- Account deletion management.
- Archived clinical record consultation.

### Super Administration

- Dedicated super administrator role.
- Individual appointment deletion.
- Individual clinical record deletion.
- Operation confirmation.
- Privileged deletion audit records.
- Role-based restrictions for sensitive operations.

### User Interface

- Responsive web interfaces.
- Light and dark modes.
- Multilingual interface.
- Persistent user preferences.
- Interactive navigation menus.
- Custom notifications.
- Help center.
- Dedicated dashboards for different user roles.
- Medical specialty icons.

---

## 👥 User Roles

### Patient

Patients can request medical appointments, consult physician availability, manage their appointments, update their contact information, and access authorized clinical records.

### Physician

Physicians can consult their medical schedules, manage assigned appointments, register clinical records, provide their handwritten signature, and export authorized clinical records to PDF.

### Administrator

Administrators can manage patients, physicians, appointments, schedules, account statuses, and physician verification requests.

### Super Administrator

Super administrators have access to administrative functionality and additional permissions for individual appointment and clinical record deletion.

### Role Permissions

| Feature | Patient | Physician | Admin | Super Admin |
|---|:---:|:---:|:---:|:---:|
| Login | ✅ | ✅ | ✅ | ✅ |
| Request appointments | ✅ | — | — | — |
| Manage own appointments | ✅ | — | — | — |
| Consult assigned schedule | — | ✅ | — | — |
| Manage assigned appointments | — | ✅ | — | — |
| Create clinical records | — | ✅ | — | — |
| Sign clinical records | — | ✅ | — | — |
| Consult authorized records | ✅ | ✅ | ✅ | ✅ |
| Manage patients | — | — | ✅ | ✅ |
| Verify physicians | — | — | ✅ | ✅ |
| Manage accounts | — | — | ✅ | ✅ |
| Delete appointments permanently | — | — | — | ✅ |
| Delete clinical records permanently | — | — | — | ✅ |

> This table describes the intended role-based functionality. Individual resource permissions must be validated through testing.

---

## 🛠 Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| HTML5 | Web page structure |
| CSS3 | Styling and visual presentation |
| JavaScript | Client-side functionality |
| Pug | Server-side template rendering |
| Tailwind CSS | Interface styling |
| PostCSS | CSS processing |

### Backend

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js | Web application framework |
| Sequelize | Object-relational mapping |
| JSON Web Token | User authentication |
| Bcrypt | Password hashing |
| Express Validator | Input validation |
| Multer | File upload management |
| Dotenv | Environment configuration |
| Csurf | CSRF protection |
| Cookie Parser | HTTP cookie handling |

### Database

| Technology | Purpose |
|---|---|
| PostgreSQL | Relational database |
| Sequelize | Database models and relationships |
| SQL | Database migrations |
| JSONB | Structured clinical information |

### Integrations

| Technology | Purpose |
|---|---|
| Nodemailer | Email delivery |
| WhatsApp Cloud API | Appointment reminders |
| PDFKit | Clinical record PDF generation |
| Faker | Synthetic test data generation |

### Development and Testing

| Technology | Purpose |
|---|---|
| Git | Version control |
| GitHub | Repository management |
| Nodemon | Development server reload |
| Jest | Automated testing |
| Supertest | HTTP request testing |

---

## 🏗 System Architecture

SIGCMI follows the **Model-View-Controller (MVC)** architectural pattern.

The application separates database operations, business logic, HTTP request handling, authentication, and user interface rendering into different components.

| Component | Responsibility |
|---|---|
| Models | Database entities and relationships |
| Views | User interface rendering |
| Controllers | Business logic and request processing |
| Routes | HTTP endpoint definitions |
| Middleware | Authentication, authorization, and file processing |
| Helpers | Reusable functions and integrations |
| Configuration | Database connection settings |
| Database | Persistent application data |

The system diagrams are maintained in the existing [GitHub Wiki](https://github.com/ADSO001/ADSO_3231252_001/wiki).

---

## 📁 Project Structure

```text
ADSO_3231252_001/
│
├── config/
│   └── db.js
│
├── controllers/
│   ├── adminControllers.js
│   ├── citaControllers.js
│   ├── historiaClinicaController.js
│   ├── medicalControllers.js
│   ├── superadminControllers.js
│   └── usuariosControllers.js
│
├── database/
│   └── migrations/
│
├── helpers/
│   ├── cronRecordatorios.js
│   ├── eliminarCuenta.js
│   ├── eliminarRegistroClinico.js
│   ├── emails.js
│   ├── estadoCuenta.js
│   ├── filtroHistoriasArchivadas.js
│   ├── firmaClinica.js
│   ├── limpiarCuentasNoConfirmadas.js
│   ├── ocultarCorreo.js
│   ├── pdfGenerator.js
│   ├── roles.js
│   ├── tokens.js
│   └── whatsapp.js
│
├── middleware/
│   ├── protegerRuta.js
│   ├── rutaAdmin.js
│   ├── rutaMedico.js
│   ├── rutaSuperadmin.js
│   └── subirDocumento.js
│
├── models/
│   ├── usuarios.js
│   ├── cita.js
│   ├── historiaClinica.js
│   └── index.js
│
├── public/
│   ├── css/
│   ├── img/
│   ├── js/
│   └── uploads/
│
├── routes/
│   ├── adminRoutes.js
│   ├── citaRoutes.js
│   ├── historiaClinicaRoutes.js
│   ├── medicalRoutes.js
│   ├── patientController.js
│   ├── perfilRoutes.js
│   ├── superadminRoutes.js
│   └── usuariosRoutes.js
│
├── seed/
│   ├── README.md
│   ├── SUPERADMIN.md
│   ├── demoSeeder.js
│   ├── seeder.js
│   └── superadminSeeder.js
│
├── tests/
│   └── manual/
│
├── views/
│   ├── layout/
│   └── templates/
│
├── .env.example
├── .gitignore
├── app.js
├── index.js
├── package.json
├── package-lock.json
└── postcss.config.js
```

> Simplified directory structure based on the PUG_TRANSFER branch.

---

## 🗄 Database

SIGCMI uses PostgreSQL as its relational database management system and Sequelize for defining database models and relationships.

### Main Models

| Model | File | Description |
|---|---|---|
| Usuario | `models/usuarios.js` | User accounts, roles, personal information, and account status |
| Cita | `models/cita.js` | Medical appointments, schedules, and appointment status |
| HistoriaClinica | `models/historiaClinica.js` | Clinical information, diagnoses, and medical records |

The system also includes an SQL migration for privileged deletion auditing.

### Model Relationships

- A patient can have multiple medical appointments.
- A physician can have multiple assigned appointments.
- A patient can have multiple clinical records.
- A physician can register multiple clinical records.
- An appointment can be associated with a clinical record.
- Nullable relationships support the preservation of archived records after account deletion.

### Appointment Statuses

| Status | Description |
|---|---|
| `pendiente` | Pending confirmation |
| `confirmada` | Confirmed appointment |
| `cancelada` | Canceled appointment |
| `completada` | Completed appointment |

### Account Statuses

| Status | Description |
|---|---|
| `activa` | Active account |
| `inactiva` | Inactive account |
| `eliminada` | Deleted account status |

### Database Migrations

```text
database/migrations/
├── 20261108_ampliar_historia_clinica.sql
├── 20261128_conservar_historial.sql
├── 20261128_estado_cuenta.sql
└── 20261203_superadmin.sql
```

The application initializes the database using Sequelize and applies selected SQL migrations during startup.

---

## 📦 Installation

### Prerequisites

Make sure the following tools are installed:

- Node.js in a compatible LTS version.
- npm.
- PostgreSQL.
- Git.

### 1. Clone the Repository

```bash
git clone https://github.com/ADSO001/ADSO_3231252_001.git
```

### 2. Open the Project Directory

```bash
cd ADSO_3231252_001
```

### 3. Switch to the Implementation Branch

```bash
git checkout PUG_TRANSFER
```

### 4. Install Dependencies

```bash
npm ci
```

### 5. Create the Database

Create a local PostgreSQL database:

```sql
CREATE DATABASE sigcmi;
```

### 6. Configure Environment Variables

Create the `.env` file from `.env.example`.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**Linux, macOS, or Git Bash:**

```bash
cp .env.example .env
```

Edit the `.env` file according to your local database and service configuration.

### 7. Start the Application

```bash
npm start
```

For development mode:

```bash
npm run dev
```

### 8. Open the Application

Open the following address in your browser:

```text
http://localhost:3000/mainview
```

---

## ⚙️ Environment Variables

The project uses environment variables to configure the application, database, authentication, email delivery, and WhatsApp integration.

```dotenv
# Application Configuration
PORT=3000
BACKEND_URL=http://localhost
JWT_SECRET=YOUR_SECURE_JWT_SECRET

# PostgreSQL Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USER=YOUR_DATABASE_USER
DB_PASS=YOUR_DATABASE_PASSWORD
DB_NAME=sigcmi

# Email Configuration
EMAIL_HOST=YOUR_SMTP_HOST
EMAIL_PORT=587
EMAIL_USER=YOUR_SMTP_USER
EMAIL_PASS=YOUR_SMTP_PASSWORD

# WhatsApp Configuration
WHATSAPP_TOKEN=YOUR_WHATSAPP_TOKEN
WHATSAPP_PHONE_ID=YOUR_PHONE_ID
WHATSAPP_VERSION=YOUR_API_VERSION
```

| Variable | Description |
|---|---|
| `PORT` | Application server port |
| `BACKEND_URL` | Application base URL |
| `JWT_SECRET` | Secret used for JWT authentication |
| `DB_HOST` | PostgreSQL server address |
| `DB_PORT` | PostgreSQL server port |
| `DB_USER` | Database username |
| `DB_PASS` | Database password |
| `DB_NAME` | Database name |
| `EMAIL_HOST` | SMTP server address |
| `EMAIL_PORT` | SMTP server port |
| `EMAIL_USER` | SMTP username |
| `EMAIL_PASS` | SMTP password |
| `WHATSAPP_TOKEN` | WhatsApp API access token |
| `WHATSAPP_PHONE_ID` | WhatsApp phone number identifier |
| `WHATSAPP_VERSION` | WhatsApp API version |

> [!IMPORTANT]
> Never commit the `.env` file, real credentials, API tokens, or sensitive information to the repository.

---

## 💻 Available Scripts

The following scripts are defined in `package.json`.

| Command | Description |
|---|---|
| `npm start` | Starts the application |
| `npm run dev` | Starts the development server using Nodemon |
| `npm run css` | Compiles Tailwind CSS in watch mode |
| `npm run build:css` | Configured CSS production build |
| `npm test` | Runs automated tests |
| `npm run seed` | Executes the main database seeder |
| `npm run seed:demo` | Generates synthetic demo data |
| `npm run seed:superadmin` | Executes the super administrator seeder |

> [!NOTE]
> The configured `build:css` script references `src/css/app.css`, which is not present in the inspected implementation branch. Its input path should be reviewed before execution.

---

## 🌱 Demo Data

The repository includes a demo seeder that uses Faker to generate synthetic patient and physician accounts.

### Windows PowerShell

```powershell
$env:ALLOW_DEMO_SEED = "true"

npm.cmd run seed:demo -- --medicos=5 --pacientes=20

Remove-Item Env:ALLOW_DEMO_SEED
```

### Linux or Git Bash

```bash
ALLOW_DEMO_SEED=true npm run seed:demo -- --medicos=5 --pacientes=20
```

### Seeder Files

- [Demo Seeder](https://github.com/ADSO001/ADSO_3231252_001/blob/PUG_TRANSFER/seed/README.md)
- [Super Administrator Seeder](https://github.com/ADSO001/ADSO_3231252_001/blob/PUG_TRANSFER/seed/SUPERADMIN.md)

> [!WARNING]
> Execute database seeders exclusively in development or testing environments. Never use real patient information for testing.

---

## 🔗 Application Routes

### Authentication and Registration

| Method | Route | Description |
|---|---|---|
| GET | `/mainview` | Main landing page |
| GET | `/help` | Help center |
| GET | `/login` | Login page |
| POST | `/login` | User authentication |
| GET | `/pacientRegistration` | Patient registration page |
| POST | `/pacientRegistration` | Patient registration |
| GET | `/medicalRegistration` | Physician registration page |
| POST | `/medicalRegistration` | Physician registration |
| GET | `/confirmar/:token` | Email account confirmation |
| GET | `/forgotPassword` | Password recovery page |
| POST | `/forgotPassword` | Password recovery request |
| GET | `/forgotPassword/:token` | Password reset page |
| POST | `/forgotPassword/:token` | Update password |
| POST | `/cerrar-sesion` | User logout |
| GET | `/verificar-sesion` | Session verification |

### Patient Routes

| Method | Route | Description |
|---|---|---|
| GET | `/patientPanel` | Patient dashboard |
| GET | `/paciente/agendar` | Appointment scheduling |
| POST | `/citas/crear` | Create appointment |
| POST | `/citas/:id/cancelar` | Cancel appointment |
| POST | `/citas/:id/reprogramar` | Reschedule appointment |
| GET | `/mi-perfil` | User profile |
| POST | `/mi-perfil` | Update user profile |

### Physician Routes

| Method | Route | Description |
|---|---|---|
| GET | `/medicalPanel` | Physician dashboard |
| GET | `/medico/mi-agenda` | Physician schedule |
| POST | `/medico/citas/:id/estado` | Update appointment status |
| POST | `/medico/historia-clinica` | Create clinical record |

### Clinical Record Routes

| Method | Route | Description |
|---|---|---|
| GET | `/historia-clinica/:id` | View authorized clinical record |
| GET | `/historia-clinica/pdf/:id` | Export authorized clinical record |

### Administrator Routes

| Method | Route | Description |
|---|---|---|
| GET | `/adminPanel` | Administrative dashboard |
| GET | `/patientManagement` | Patient management |
| GET | `/patientManagement/:id` | Patient details |
| GET | `/managementDoctors` | Physician management |
| GET | `/physicianManagement` | Physician management view |
| GET | `/managementSpecialities` | Specialty-related and physician verification view |
| GET | `/appointmentScheduleAdmin` | Appointment management |
| GET | `/doctorsHours` | Medical schedules |
| POST | `/aprobar-medico/:id` | Approve physician |
| POST | `/rechazar-medico/:id` | Reject physician |
| GET | `/admin/configuracion` | Account management |
| GET | `/admin/historias-archivadas` | Archived clinical records |
| POST | `/admin/cuentas/:id/estado` | Update account status |

### Super Administrator Routes

| Method | Route | Description |
|---|---|---|
| GET | `/superadmin/citas/:id/eliminar` | Appointment deletion confirmation |
| POST | `/superadmin/citas/:id/eliminar` | Delete appointment |
| GET | `/superadmin/historias/:id/eliminar` | Clinical record deletion confirmation |
| POST | `/superadmin/historias/:id/eliminar` | Delete clinical record |

---

## 🔒 Security

The application includes security mechanisms for authentication, authorization, account management, and protected operations.

| Mechanism | Implementation |
|---|---|
| Authentication | JSON Web Token |
| Password hashing | Bcrypt |
| Authorization | Role-based middleware |
| CSRF protection | Csurf middleware |
| Input validation | Express Validator |
| File handling | Multer |
| Environment configuration | Dotenv |
| Session management | HTTP cookies |
| Token generation | Cryptographic random values |
| Document access | Authentication and authorization controls |
| Privileged deletion | Confirmation and audit records |
| HTTP security | Basic security headers |
| Account management | Account status validation |

### Authentication Middleware

```text
middleware/
├── protegerRuta.js
├── rutaAdmin.js
├── rutaMedico.js
└── rutaSuperadmin.js
```

These middleware components restrict access to protected application routes according to authentication status and user roles.

> [!IMPORTANT]
> SIGCMI is an academic software project. Its security mechanisms do not constitute a formal security certification or authorization to process real clinical information.

---

## 🧪 Testing

The repository includes automated tests developed using Jest and Supertest.

### Run Tests

```bash
npm test
```

### Testing Structure

```text
tests/
├── autenticacion-permitir.test.js
├── autenticacion.test.js
├── eliminar-cuenta.test.js
├── errores.test.js
├── estado-cuenta-sesion.test.js
├── favicon.test.js
├── helpers.test.js
├── medical.test.js
├── perfil-contacto.test.js
├── rol-admin.test.js
├── rol-medico.test.js
├── seguridad.test.js
├── servidor.test.js
├── upload.test.js
├── usuarios.test.js
│
└── manual/
    ├── preferencias-check.mjs
    └── superadmin-check.mjs
```

### Testing Categories

- Authentication and session validation.
- Role authorization.
- User management.
- Physician functionality.
- Account status management.
- Account deletion.
- Contact information validation.
- File uploads.
- Security controls.
- Server responses.
- Helper functions.
- User preferences.
- Super administrator operations.

Test results must be obtained by executing the test suite.

---

## 🌐 Customization

### Supported Languages

| Language | Code |
|---|---|
| Spanish | ES |
| English | EN |
| French | FR |
| German | DE |
| Portuguese | PT |

### Appearance

- Light mode.
- Dark mode.
- Persistent theme preferences.
- Persistent language preferences.
- Responsive interfaces.

### Preference Files

```text
public/
├── css/
│   └── preferences.css
│
└── js/
    ├── preferences.js
    └── i18n-catalog.js
```

---

## 📝 User Stories

The repository contains feature branches associated with the following user stories.

| ID | User Story |
|---|---|
| UHW01 | Patient Registration |
| UHW02 | Physician Registration |
| UHW03 | User Login |
| UHW04 | Administrator Main Dashboard |
| UHW05 | Patient Management |
| UHW06 | Patient Dashboard |
| UHW07 | Appointment Schedule |
| UHW08 | Password Recovery |
| UHW09 | Physician Working Hours |
| UHW10 | Specialty Management |
| UHW11 | Patient Medical History |
| UHW12 | Patient Appointment Request |
| UHW13 | Physician Current Schedule |
| UHW14 | Physician Upcoming Appointments |
| UHW15 | Physician Appointment History |
| UHW16 | Physician Management |

These identifiers correspond to existing repository branches.

Acceptance criteria, development tasks, and feature tracking are available in the repository's issue section.

[View GitHub Issues](https://github.com/ADSO001/ADSO_3231252_001/issues)

---

## 🌿 Repository Branches

### Main and Integration Branches

| Branch | Description |
|---|---|
| `main` | Default repository branch |
| `develop` | Development branch |
| `release` | Release branch |
| `PUG_TRANSFER` | Integrated Pug-based implementation |
| `master` | Historical development branch |

### Additional Development Branches

```text
Develop_login
VinascoAdmin
backend_dylan
frontend_dylan
frontend_felipe
frontend_leo
vinasco
```

### Feature Branches

```text
feature/UHW01_PatientRegistration
feature/UHW02_MedicalRegistration
feature/UHW03_UserLogin
feature/UHW04_AdminWiew_mainDashBoard
feature/UHW05_-PatientManagement_-AdminView
feature/UHW06_PatientPanel
feature/UHW07_AppointmentSchedule
feature/UHW08_RecoverPassword
feature/UHW09_doctorsHours
feature/UHW10_ManagementSpecialties_AdminView
feature/UHW11_MedicalHistoryPatientView
feature/UHW12_MakeAnAppointmentPatientView
feature/UHW13_currentSchedule_DoctorView
feature/UHW14_nextAppointments_doctorView
feature/UHW15_appointmentsHistory_doctorView
feature/UHW16_-PhysicianManagement
```

[View All Repository Branches](https://github.com/ADSO001/ADSO_3231252_001/branches)

---

## 📚 Project Wiki

The existing project diagrams are maintained in the GitHub Wiki.

Visit the Wiki to explore the diagrams provided by the development team.

<div align="center">

  [![Wiki](https://img.shields.io/badge/GitHub-Project_Wiki-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/ADSO001/ADSO_3231252_001/wiki)

</div>

### Repository Resources

| Resource | Link |
|---|---|
| Project Wiki | [View Wiki](https://github.com/ADSO001/ADSO_3231252_001/wiki) |
| Source Code | [PUG_TRANSFER](https://github.com/ADSO001/ADSO_3231252_001/tree/PUG_TRANSFER) |
| Issues | [View Issues](https://github.com/ADSO001/ADSO_3231252_001/issues) |
| Pull Requests | [View Pull Requests](https://github.com/ADSO001/ADSO_3231252_001/pulls) |
| Branches | [View Branches](https://github.com/ADSO001/ADSO_3231252_001/branches) |
| Commit History | [View Commits](https://github.com/ADSO001/ADSO_3231252_001/commits/PUG_TRANSFER) |

---

## 👨‍💻 Contributors

SIGCMI is collaboratively developed by apprentices from the Software Analysis and Development training program at SENA.

<div align="center">

  <a href="https://github.com/ADSO001/ADSO_3231252_001/graphs/contributors">
    <img src="https://contrib.rocks/image?repo=ADSO001/ADSO_3231252_001" alt="Project Contributors">
  </a>

  <br>

  ### ADSO — Group 3231252

  Software Analysis and Development

  Servicio Nacional de Aprendizaje — SENA

  [View All Contributors](https://github.com/ADSO001/ADSO_3231252_001/graphs/contributors)

</div>

---

## 📄 License

The project's `package.json` declares the ISC license.

---

<div align="center">

  <img src="https://raw.githubusercontent.com/ADSO001/ADSO_3231252_001/PUG_TRANSFER/public/img/logo.png" alt="SIGCMI Logo" width="90">

  ### SIGCMI

  **Medical Appointment Management System**

  Software Analysis and Development

  SENA — ADSO 3231252

  <br>

  [![GitHub](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github)](https://github.com/ADSO001/ADSO_3231252_001)

  [Back to Top](#sigcmi)

</div>
