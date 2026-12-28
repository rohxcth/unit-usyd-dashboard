# Setting Up the UNIT USYD Dashboard — Beginner Guide

Hey! This guide walks you through everything from scratch. No experience needed.
Estimated time: **20–30 minutes**.

---

## Part 1 — Install the tools you need

### 1. Install Node.js
Node.js lets you run the project on your computer.

1. Go to **https://nodejs.org**
2. Click the big green **"LTS"** download button (the left one)
3. Open the downloaded file and click **Next** through all the steps
4. When it finishes, click **Finish**

### 2. Install Git
Git lets you download and sync code.

1. Go to **https://git-scm.com/downloads**
2. Click **Windows**
3. Download and run the installer — click **Next** through everything, don't change any options
4. Click **Finish**

### 3. Install VS Code (code editor)
1. Go to **https://code.visualstudio.com**
2. Click the big blue **Download for Windows** button
3. Run the installer, click through all steps, leave all boxes ticked
4. Click **Finish** — VS Code will open automatically

### 4. Install Claude (AI assistant)
Claude can read this guide and the codebase and help you understand or fix anything.

1. Go to **https://claude.ai/download**
2. Download and install the Claude desktop app
3. Sign up for a free account
4. Once installed, open Claude and you're good to go

> **Tip:** You can open this file in Claude and ask it anything — e.g. "explain what this project does" or "help me understand how to make changes".

---

## Part 2 — Accept the GitHub invite

Rohith will send you a GitHub collaborator invite to your email.

1. Check your email for a message from **GitHub** with subject "You've been invited..."
2. Click the **"Accept invitation"** button in the email
3. If you don't have a GitHub account, it will ask you to create one first (free, just needs an email)

---

## Part 3 — Download the project

1. Press **Windows key**, type `cmd`, and open **Command Prompt**
2. Copy and paste this command, then press **Enter**:

```
cd Desktop
```

3. Then copy and paste this and press **Enter**:

```
git clone https://github.com/rohxcth/unit-usyd-dashboard.git
```

4. Wait for it to finish — you'll see files downloading
5. Then run this:

```
cd unit-usyd-dashboard
```

---

## Part 4 — Get the secret config file from Rohith

The project needs a file called `.env.local` to connect to the database and other services.
**Rohith will send this file to you directly** (over iMessage/WhatsApp/email — not GitHub).

Once you receive it:
1. Save the file to your Desktop
2. Move it into the `unit-usyd-dashboard` folder on your Desktop

> The file name starts with a dot (`.env.local`) — it may look invisible in File Explorer. That's normal.

---

## Part 5 — Install the project's dependencies

Back in Command Prompt (still in the `unit-usyd-dashboard` folder), run:

```
npm install
```

This downloads all the code libraries the project needs. It may take a minute or two.

---

## Part 6 — Run the project

```
npm run dev
```

Then open your browser and go to:

```
http://localhost:3000
```

You should see the dashboard! 🎉

---

## Part 7 — Open the project in VS Code

To edit code:

1. Open **VS Code**
2. Click **File → Open Folder**
3. Navigate to your Desktop → select the `unit-usyd-dashboard` folder → click **Select Folder**

You'll see all the project files on the left side. The main pages are in the `app/` folder.

---

## Part 8 — Using Claude to help you

Once you have Claude installed and the project open in VS Code:

1. Open Claude
2. You can drag files from VS Code into Claude and ask questions like:
   - "What does this file do?"
   - "How do I change the colour of this button?"
   - "I got this error — what does it mean?"
3. Claude can also help you write new code — just describe what you want in plain English

---

## Part 9 — Saving and sharing your changes (Git basics)

When you've made changes and want to share them with Rohith:

1. In VS Code, click the **branch icon** on the left sidebar (looks like a fork in the road)
2. You'll see your changed files listed
3. Hover over a file and click the **+** button to stage it
4. Type a short message describing what you changed (e.g. "updated homepage text")
5. Click the **✓ Commit** button
6. Then click **Sync Changes** to push it to GitHub

Rohith will then be able to pull your changes on his end.

---

## If something goes wrong

- **"npm is not recognized"** → Node.js didn't install correctly. Restart your computer and try again.
- **"git is not recognized"** → Git didn't install correctly. Restart your computer and try again.
- **Page won't load / errors on screen** → Make sure you have the `.env.local` file in the project folder.
- **Anything else** → Ask Claude, or screenshot it and send it to Rohith!
