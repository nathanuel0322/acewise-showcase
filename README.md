# AceWise

AceWise is a career-readiness platform for students in New York City. Each student follows one path: discover their interests, connect with a mentor, build skills through interactive modules, take an internship at a worksite, and apply for jobs. Instructors run the modules and surveys, and administrators organize students into groups and track how each one is doing.

It was used by students from over 15 schools in New York City. After surveys and real-time notifications went in, the survey completion rate rose by 73%, so instructors heard back from far more of their students.

I built it with a small team from October 2023 to November 2024 as the full stack developer. I wrote most of the web app: 182 of its 327 commits and about 81% of the lines added to its source code.

The real repo belongs to the company and stays private. This repo is the public version: how the app is put together, the parts I'm proudest of, and a few code excerpts. Keys, service addresses, student data, and teammates' names are all left out.

<p>
  <img src="screenshots/student-path.png" alt="The student path for a marketing student: Discover, Connect, Skill Development, Internship, and Job" width="98%">
</p>

These screenshots show the real app running on my machine against made-up data, because the production backend no longer exists. Every name, group, and worksite in them is fictional.

<p>
  <img src="screenshots/instructor-home.jpg" alt="Instructor home: a table of students with their worksite, percent of surveys completed, and percent of modules completed" width="98%">
</p>
<p>
  <img src="screenshots/learn.jpg" alt="A student's Learn page: the suggested next module, the module list, and recent tasks with points" width="49%">
  <img src="screenshots/builder.jpg" alt="The module builder editing a lesson with text, an image, and a multiple-choice question, next to buttons for adding each block type" width="49%">
</p>

## Architecture

```mermaid
flowchart LR
    subgraph browser["Browser: React + TypeScript (Vite, on Netlify)"]
        app["Web app<br/>students, instructors, admins"]
    end

    db["Supabase<br/>auth, Postgres, realtime, RPCs"]
    fn["Netlify function<br/>(Express)"]
    b2["Backblaze B2<br/>module media, uploads, profile pictures"]
    mongo["MongoDB Atlas"]
    email["EmailJS<br/>group invites"]
    push["OneSignal<br/>push notifications"]
    places["Google Places<br/>worksite addresses"]

    app -->|"auth, queries, live updates"| db
    app -->|"upload URL and token"| fn
    app -->|"direct upload with SHA-1"| b2
    fn --> b2
    fn --> mongo
    app --> email
    app --> push
    app --> places
```

- **Supabase is the backend.** Sign-in, the Postgres database, and live updates all come from Supabase, so the React app queries its own rows with no API server in between. Each user is subscribed to changes on their own profile row, so when an admin moves a student to a new group, the student sees it without a reload.
- **Uploads go straight to storage.** Module images and videos, student work, and profile pictures are sent from the browser to Backblaze B2. The only server code is a small Express app on Netlify Functions, which hands out a short-lived upload URL and token. Each upload carries a SHA-1 checksum, and B2 refuses any file whose bytes don't match it.
- **Invite-only sign-up.** New users sign up with an invite code, which sets their role. Admins invite students in bulk by email, and each link carries the group the student is joining.

## Who uses it

| Role | What they can do |
| --- | --- |
| Student | Finish onboarding, work through assigned modules, answer surveys, post in their group's forum, see the leaderboard, upload work, and track their own progress |
| Instructor | Build interactive modules, write and assign surveys, review answers, file daily reports, and see each student's portfolio |
| Administrator | Everything an instructor can do, plus import rosters, form groups, assign worksites, send invites, manage users, and read instructors' daily reports |
| Super admin | See students, mentors, and survey results in one place |

Mentors and worksites have their own profiles, and they show up in the matching tables next to each student.

The role lives in the Supabase user's metadata, and it decides which table (students, instructors, administrators, mentors, or worksites) the app loads the profile from. Every new user goes through onboarding before anything else.

## The parts I'm proudest of

**Onboarding.** Students answer twelve questions about their background, learning style, work style, the sector they want to work in, and the support they need. The answers are saved to their profile, so instructors and mentors can see where a student wants to go before the first meeting. Worksites pick their address with Google Places autocomplete, and the app stores the coordinates.

**Groups from a spreadsheet.** Schools already had their rosters in Excel or CSV files. An admin uploads the file, the app parses it in the browser and shows it as a table, and then the admin drags students into groups and picks each group's worksite. Saving the groups sends every student an invitation by email.

**Surveys that people actually finished.** An instructor writes a survey and assigns it to their students. Each survey records who has completed it, so:

- Every student sees a to-do list of the surveys they haven't finished yet.
- The instructor home page shows each student's survey completion rate next to their module progress.
- Students can turn on web push notifications through OneSignal.

This is the feature behind the 73% jump in completion.

**Interactive modules.** A teammate and I built a slide-based lesson builder. Each slide holds blocks of text, images, videos, free-response questions, and multiple-choice questions. Instructors drag blocks to reorder them and drop a block on the trash to delete it, along with its file in storage. YouTube links turn into embeds, and drafts are saved locally, so a closed tab doesn't lose work. Admins can export a student's answers to a Word document.

**Profile pictures.** Students crop their photo to a circle in the browser. The crop is drawn on an OffscreenCanvas at the photo's full resolution, then compressed to 0.75 MB or less before it's uploaded.

Excerpts:

- [excerpts/user_session.ts](excerpts/user_session.ts): loading the user's role and profile, and the realtime subscription that keeps it current.
- [excerpts/b2_upload.ts](excerpts/b2_upload.ts): the direct upload to B2, replacing the file's old version.
- [excerpts/circle_crop.ts](excerpts/circle_crop.ts): the circular crop and compression.

Each excerpt is my own code, trimmed for reading. Logging and commented-out code are removed, and no logic is added. In the upload excerpt, the storage bucket's address is replaced with a constant.

## Data model

| Table | What it holds |
| --- | --- |
| `students` | Profile, group, mentor, score, onboarding answers, and assigned modules |
| `instructors` | Profile and daily reports |
| `administrators` | Profile and organization |
| `mentors`, `worksites` | Mentor and worksite profiles, including worksite coordinates |
| `studentgroups` | A group, with its admin, instructor, and worksite |
| `studentgroup_modules` | Which modules each group is assigned |
| `modules` | Slides, answer templates, and assignments |
| `surveys` | Questions, responses, and who has completed them |
| `forum` | Posts and their comments, per group |
| `tasks` | Students' recent tasks |

A database view joins students to their instructors, so an instructor's home page loads their students in one query. Changing a student's password and deleting users run as Postgres functions that the app calls through Supabase.

## What I'd change

AceWise was my first platform with this many roles, and I built most of it while learning Supabase. If I rebuilt it today:

- **Tests.** There are none. The survey completion math and the group import are the first things I'd cover, the way my booking platform now has 120 tests in CI.
- **Check everything on the server.** The file routes in the Netlify function trusted the browser, and so did the invite code check at sign-up. I'd require a signed-in Supabase user on every route, lock down which origins can call them, and check invite codes in the database.
- **One place for passwords.** A second copy of password hashes lived in MongoDB to repair Supabase sign-ins that failed. I'd let Supabase own passwords alone and drop MongoDB.
- **Rows instead of arrays.** Survey responses, forum comments, and daily reports are arrays inside one row, and each new entry rewrites the whole array. Two students submitting at the same moment can overwrite each other. Separate tables would make each entry its own insert.
- **Smaller components.** Onboarding is about 980 lines, and the module builder is about 820. I'd split them up, and I'd also merge the three upload cards and two crop popups that grew apart.
- **Smoke-test config changes.** Near the end, I moved the build from Create React App to Vite. Vite only exposes environment variables with its own prefix, so push notifications, email invites, and address autocomplete lost their keys. A quick test of each feature after the move would have caught it.
- **Finish mentor matching.** The page lists each student's mentor and worksite, but the buttons to add students and shuffle matches were never wired up.

## Stack

`React` `TypeScript` `Vite` `Supabase` `PostgreSQL` `Netlify Functions` `Express` `MongoDB` `Backblaze B2` `EmailJS` `OneSignal` `Google Places API` `Material UI` `Tailwind CSS`
