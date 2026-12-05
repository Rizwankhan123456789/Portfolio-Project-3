# Study Habits Research Survey

This is Portfolio Project #3: an online research survey made with HTML, CSS, JavaScript and a small Node.js server. It collects anonymous answers about study habits and saves them into one dataset. The project owner can review the responses and download a CSV file.

## Run the project on Windows

1. Install Node.js version 18 or later if it is not already installed.
2. Open this folder in Visual Studio Code.
3. Open **Terminal → New Terminal**.
4. Run:

   ```powershell
   node server.js
   ```

5. The terminal prints a local web address and an administrator key. Open the address in a browser.
6. Complete the survey once or more to add sample answers.
7. Scroll down to **Survey dataset** and enter the administrator key from the terminal. You can review the answers and download a CSV.
8. To stop the server, focus the terminal and press **Ctrl+C**.

No dependencies need to be installed. The server uses built-in Node.js features only. The Windows shortcut `run.cmd` starts the server as well.

## What participants can answer

The six questions ask about weekly study time, a helpful study method, planning, breaks, study environment and self-rated focus. The survey does not ask for names, email addresses or other identifying details. Answers are stored in `data/responses.json`; that file is created the first time an answer is submitted.

## How this meets the assignment

- It is an HTML online questionnaire, one of the two project types listed in the brief.
- It records responses in a dataset.
- It can be demonstrated in a browser and explained in a short code walkthrough.
- It can be completed individually or with classmates; add actual team details if working in a group.

The brief does not specify a submission site or file format. Ask your teacher whether the project must be published to a public URL or whether a live local demonstration is acceptable.

## Important hosting note

When run on your laptop, only people who can reach your laptop can submit responses. For remote participants, host the Node.js server on a service that supports Node.js and keeps files between restarts. Set a private `ADMIN_KEY` environment variable on that service and use HTTPS. Keep the administrator key private. This demo stores its dataset in a JSON file; some hosting services erase local files when an app restarts, so confirm persistent storage is available before using it for real research.

## Project files

- `public/index.html`: survey form and researcher dashboard.
- `public/styles.css`: page layout, colors and responsive styling.
- `public/app.js`: form validation, response submission and dashboard display.
- `server.js`: web server, input checks, JSON storage and CSV download.
- `data/responses.json`: created automatically to store responses.

## Presentation outline

1. Explain that the tool gathers anonymous information about study habits.
2. Fill in the six questions and submit the form.
3. Show the success message, then open the researcher dataset with the key from the server terminal.
4. Point out the summary, response table and CSV download.
5. Explain that HTML defines the form, CSS styles it, JavaScript validates and sends answers, and Node.js saves them to a shared file.
6. Mention that the program does not collect names or email addresses.
