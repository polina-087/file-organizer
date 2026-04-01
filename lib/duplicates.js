import { EventEmitter } from 'events';
import fs from 'fs';
import fsPromises from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

function formatSize(bytes) {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default class DuplicateFinder extends EventEmitter {
    constructor() {
        super();
        this.files = [];
        this.groups = new Map();
    }

    async find(directory) {
        await this._collectFiles(directory);
        
        let processed = 0;
        for (const filePath of this.files) {
            const hash = await this._calculateHash(filePath);
            if (!this.groups.has(hash)) {
                this.groups.set(hash, []);
            }
            this.groups.get(hash).push(filePath);
            processed++;
            this.emit('file-processed', { current: processed, total: this.files.length });
        }

        const duplicates = new Map();
        let totalWasted = 0;

        for (const [hash, paths] of this.groups.entries()) {
            if (paths.length > 1) {
                const stats = await fsPromises.stat(paths[0]);
                const size = stats.size;
                const wasted = size * (paths.length - 1);
                totalWasted += wasted;
                duplicates.set(hash, { paths, size, wasted });
            }
        }

        this.emit('duplicates-found', { groups: duplicates, totalWasted });
    }

    async _collectFiles(dir) {
        const entries = await fsPromises.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                await this._collectFiles(fullPath);
            } else {
                this.files.push(fullPath);
            }
        }
    }

    _calculateHash(filePath) {
        return new Promise((resolve, reject) => {
            const hash = crypto.createHash('sha256');
            const stream = fs.createReadStream(filePath);
            stream.on('data', (chunk) => hash.update(chunk));
            stream.on('end', () => resolve(hash.digest('hex')));
            stream.on('error', reject);
        });
    }

    printReport(results) {
        console.log(`\nFound ${results.groups.size} duplicate groups (${formatSize(results.totalWasted)} wasted):`);
        
        let i = 1;
        for (const [hash, data] of results.groups.entries()) {
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log(`Group ${i++} (${data.paths.length} copies, ${formatSize(data.size)} each):`);
            console.log(`  SHA-256: ${hash.substring(0, 12)}...`);
            data.paths.forEach(p => console.log(`  📄 ${p}`));
            console.log(`  Wasted space: ${formatSize(data.wasted)}`);
        }
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`💾 Total wasted space: ${formatSize(results.totalWasted)}`);
    }
}