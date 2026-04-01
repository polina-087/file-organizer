import { EventEmitter } from 'events';
import fs from 'fs/promises';
import path from 'path';

function formatSize(bytes) {
    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    } else if (bytes < 1024 * 1024 * 1024) {
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    } else {
        return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    }
}

export default class Scanner extends EventEmitter {
    constructor() {
        super();
        this.stats = {
            totalFiles: 0,
            totalSize: 0,
            byType: new Map(),
            byAge: { last7: 0, last30: 0, older90: 0 },
            filesList: [],
        };
    }

    async scan(directory) {
        this.emit('scan-start', { directory });
        
        await this._scanRecursive(directory);

        this.stats.filesList.sort((a, b) => b.size - a.size);
        const top3 = this.stats.filesList.slice(0, 3);

        this.stats.filesList.sort((a, b) => a.mtime - b.mtime);
        const oldest = this.stats.filesList[0];

        const finalStats = { ...this.stats, top3, oldest };
        this.emit('scan-complete', finalStats);
        
        return finalStats;
    }

    async _scanRecursive(currentPath) {
        try {
            const entries = await fs.readdir(currentPath, { withFileTypes: true });

            for (const entry of entries) {
                const fullPath = path.join(currentPath, entry.name);

                if (entry.isDirectory()) {
                    await this._scanRecursive(fullPath);
                } else if (entry.isFile()) {
                    await this._processFile(fullPath, entry.name);
                }
            }
        } catch (error) {
            if (error.code === 'EACCES' || error.code === 'EPERM') {
                return;
            }
            throw error;
        }
    }

    async _processFile(fullPath, fileName) {
        try {
            const stats = await fs.stat(fullPath);
            const ext = path.extname(fileName).toLowerCase() || '(other)';
            const size = stats.size;
            const mtime = stats.mtime;

            this.stats.totalFiles++;
            this.stats.totalSize += size;

            if (!this.stats.byType.has(ext)) {
                this.stats.byType.set(ext, { count: 0, totalSize: 0 });
            }
            const typeData = this.stats.byType.get(ext);
            typeData.count++;
            typeData.totalSize += size;

            const ageDays = (Date.now() - mtime.getTime()) / (1000 * 60 * 60 * 24);
            if (ageDays <= 7) this.stats.byAge.last7++;
            else if (ageDays <= 30) this.stats.byAge.last30++;
            else if (ageDays > 90) this.stats.byAge.older90++;

            this.stats.filesList.push({ name: fileName, size, mtime, fullPath });

            this.emit('file-found', { path: fullPath, size });
            
        } catch (error) {
            // pass
        }
    }

    printReport(stats) {
        console.log('📊 Scan Results:');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`Total files: ${stats.totalFiles}`);
        console.log(`Total size: ${formatSize(stats.totalSize)}\n`);

        console.log('By File Type:');
        const sortedTypes = [...stats.byType.entries()].sort((a, b) => b[1].totalSize - a[1].totalSize);
        for (const [ext, data] of sortedTypes) {
            console.log(`  ${ext.padEnd(7)} ${String(data.count).padStart(4)} files   ${formatSize(data.totalSize).padStart(8)}`);
        }

        console.log('\nFile Age:');
        console.log(`  Last 7 days:    ${stats.byAge.last7} files`);
        console.log(`  Last 30 days:   ${stats.byAge.last30} files`);
        console.log(`  Older than 90:  ${stats.byAge.older90} files`);

        console.log('\nLargest files:');
        stats.top3.forEach((file, index) => {
            console.log(`  ${index + 1}. ${file.name}    ${formatSize(file.size)}`);
        });

        if (stats.oldest) {
            const daysOld = Math.floor((Date.now() - stats.oldest.mtime.getTime()) / (1000 * 60 * 60 * 24));
            console.log(`\nOldest file: ${stats.oldest.name} (modified ${daysOld} days ago)`);
        }
    }
}