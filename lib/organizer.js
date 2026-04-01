import { EventEmitter } from 'events';
import fs from 'fs';
import fsPromises from 'fs/promises';
import path from 'path';
import { pipeline } from 'stream/promises';

const CATEGORIES = {
    Documents: ['.pdf', '.docx', '.doc', '.txt', '.md', '.xlsx', '.pptx'],
    Images: ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.bmp'],
    Archives: ['.zip', '.rar', '.tar', '.gz', '.7z'],
    Code: ['.js', '.py', '.java', '.cpp', '.html', '.css', '.json'],
    Videos: ['.mp4', '.avi', '.mkv', '.mov', '.webm'],
    Other: []
};

const LARGE_FILE_SIZE = 10 * 1024 * 1024;

export default class Organizer extends EventEmitter {
    constructor() {
        super();
        this.stats = { totalFiles: 0, totalSize: 0, byCategory: {} };
        Object.keys(CATEGORIES).forEach(cat => this.stats.byCategory[cat] = 0);
    }

    async organize(source, target) {
        this.emit('start', { source, target });

        for (const cat of Object.keys(CATEGORIES)) {
            await fsPromises.mkdir(path.join(target, cat), { recursive: true });
        }

        const files = await this._getFiles(source);
        for (const file of files) {
            try {
                const ext = path.extname(file).toLowerCase();
                const category = Object.keys(CATEGORIES).find(cat => CATEGORIES[cat].includes(ext)) || 'Other';
                
                const stats = await fsPromises.stat(file);
                const fileName = path.basename(file);
                let targetPath = path.join(target, category, fileName);

                let counter = 1;
                const nameBase = path.parse(fileName).name;
                while (fs.existsSync(targetPath)) {
                    targetPath = path.join(target, category, `${nameBase}(${counter++})${ext}`);
                }

                this.emit('copy-start', { file: fileName });

                if (stats.size >= LARGE_FILE_SIZE) {
                    await pipeline(fs.createReadStream(file), fs.createWriteStream(targetPath));
                } else {
                    await fsPromises.copyFile(file, targetPath);
                }

                this.stats.totalFiles++;
                this.stats.totalSize += stats.size;
                this.stats.byCategory[category]++;
                this.emit('copy-complete', { current: this.stats.totalFiles, total: files.length });
            } catch (error) {
                this.emit('copy-error', { file, error: error.message });
            }
        }

        this.emit('complete', { ...this.stats, target });
    }

    async _getFiles(dir) {
        let results = [];
        const list = await fsPromises.readdir(dir, { withFileTypes: true });
        for (const file of list) {
            const res = path.resolve(dir, file.name);
            if (file.isDirectory()) {
                results = results.concat(await this._getFiles(res));
            } else {
                results.push(res);
            }
        }
        return results;
    }

    printReport(stats) {
        console.log('\n✅ Organization complete!\nSummary:');
        for (const [cat, count] of Object.entries(stats.byCategory)) {
            console.log(`  ${cat.padEnd(10)}: ${String(count).padStart(3)} files`);
        }
        const sizeGB = (stats.totalSize / (1024 * 1024 * 1024)).toFixed(2);
        console.log(`\nTotal: ${stats.totalFiles} files (${sizeGB} GB)`);
    }
}