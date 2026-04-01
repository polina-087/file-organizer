# File Organizer CLI

A powerful Node.js command-line tool designed to clean up and organize your messy directories (like Downloads).

---

## Features

- **Scan** — Analyze directory contents with detailed statistics (types, size, age).
- **Duplicates** — Find identical files using SHA-256 hashing and calculate wasted space.
- **Organize** — Automatically sort files into categories (Documents, Images, Videos, etc.).
- **Cleanup** — Identify and delete old files with a safe "dry run" mode.

---

## Installation

1. Ensure you have Node.js installed (version 18+ recommended).
2. Clone or download this project.
3. In the project folder, run:

```bash
npm install
```

---

## Usage

### 1. Scan Directory

Shows total files, size distribution, largest files, and age analysis.

```bash
node file-organizer.js scan ./path/to/folder
```

### 2. Find Duplicates

Detects files with identical content using streams for efficiency.

```bash
node file-organizer.js duplicates ./path/to/folder
```

### 3. Organize Files

Copies and sorts files into categorized subfolders in the target directory.

```bash
node file-organizer.js organize ./source --output ./target
```

### 4. Cleanup Old Files

Find files older than a specific number of days.

**Dry Run (List only):**

```bash
node file-organizer.js cleanup ./path --older-than 90
```

**Actual Delete:**

```bash
node file-organizer.js cleanup ./path --older-than 90 --confirm
```

---

## Technical Architecture

- **EventEmitter** — Each command is a class extending `EventEmitter` to decouple logic from the UI.
- **Streams** — Used for calculating hashes and copying large files (>=10MB) to optimize memory usage.
- **Recursion** — Recursive directory traversal for deep scanning.
- **Error Handling** — Comprehensive `try...catch` blocks for all file system operations.

---

## Project Structure

```
file-organizer/
├── lib/
│   ├── scanner.js     # Scan command logic
│   ├── duplicates.js  # Duplicate detection logic
│   ├── organizer.js   # File sorting logic
│   └── cleanup.js     # Old files removal logic
├── file-organizer.js  # Main entry point
├── package.json       # Project configuration
└── README.md          # Documentation
```