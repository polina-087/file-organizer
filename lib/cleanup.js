import { EventEmitter } from 'events';
import fs from 'fs/promises';
import path from 'path';

export default class Cleanup extends EventEmitter {
    constructor() {
        super();
        this.toDelete = [];
        this.totalSize = 0;
    }

    async findOldFiles(directory, days) {
        const threshold = days * 24 * 60 * 60 * 1000;
        const now = Date.now();
        
        await this._scan(directory, now, threshold);
        
        this.emit('cleanup-complete', { 
            files: this.toDelete, 
            totalSize: this.totalSize 
        });
    }

    async _scan(dir, now, threshold) {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                await this._scan(fullPath, now, threshold);
            } else {
                const stats = await fs.stat(fullPath);
                const age = now - stats.mtime.getTime();
                if (age > threshold) {
                    this.toDelete.push({ path: fullPath, size: stats.size, mtime: stats.mtime });
                    this.totalSize += stats.size;
                    this.emit('file-found', { path: fullPath });
                }
            }
        }
    }

    async deleteFiles() {
        let deletedCount = 0;
        for (const file of this.toDelete) {
            await fs.unlink(file.path);
            deletedCount++;
            this.emit('file-deleted', { current: deletedCount, total: this.toDelete.length });
        }
    }
}