import Scanner from './lib/scanner.js';
import DuplicateFinder from './lib/duplicates.js';
import Organizer from './lib/organizer.js';
import Cleanup from './lib/cleanup.js';

const command = process.argv[2]; 
const directory = process.argv[3];

const drawProgressBar = (curr, tot, w = 20) => {
    const p = tot > 0 ? curr / tot : 0;
    const f = Math.round(p * w);
    return `${'█'.repeat(f)}${'░'.repeat(w - f)} ${curr}/${tot}`;
};

async function main() {
    if (!command || !directory) {
        console.error("❌ Error: Missing command or directory");
        process.exit(1);
    }

    try {
        if (command === 'scan') {
            const s = new Scanner();
            s.on('scan-start', (d) => console.log(`📂 Scanning: ${d.directory}`));
            s.on('scan-complete', (res) => s.printReport(res));
            await s.scan(directory);

        } else if (command === 'duplicates') {
            const f = new DuplicateFinder();
            f.on('file-processed', (d) => process.stdout.write(`\rHashes: ${drawProgressBar(d.current, d.total)}`));
            f.on('duplicates-found', (res) => f.printReport(res));
            await f.find(directory);

        } else if (command === 'organize') {
            const outIdx = process.argv.indexOf('--output');
            const target = outIdx !== -1 ? process.argv[outIdx + 1] : null;
            if (!target) throw new Error("Use --output <path>");
            
            const o = new Organizer();
            o.on('copy-complete', (d) => process.stdout.write(`\rProgress: ${drawProgressBar(d.current, d.total)}`));
            o.on('complete', (res) => o.printReport(res));
            await o.organize(directory, target);

        } else if (command === 'cleanup') {
            const olderIdx = process.argv.indexOf('--older-than');
            const days = olderIdx !== -1 ? parseInt(process.argv[olderIdx + 1]) : 90;
            const confirm = process.argv.includes('--confirm');

            const c = new Cleanup();
            console.log(`🧹 Looking for files older than ${days} days...`);
            
            c.on('cleanup-complete', async (res) => {
                res.files.forEach(f => console.log(`  📄 ${f.path} (${(f.size/1024/1024).toFixed(2)} MB)`));
                console.log(`\nTotal: ${res.files.length} files (${(res.totalSize/1024/1024).toFixed(2)} MB)`);
                
                if (confirm && res.files.length > 0) {
                    console.log(`\n⚠️ DELETING ${res.files.length} files...`);
                    c.on('file-deleted', (d) => process.stdout.write(`\rDeleting: ${drawProgressBar(d.current, d.total)}`));
                    await c.deleteFiles();
                    console.log('\n✅ Done!');
                } else {
                    console.log('\n⚠️ DRY RUN: No files deleted. Use --confirm to delete.');
                }
            });
            await c.findOldFiles(directory, days);
        }
    } catch (e) {
        console.error(`\n❌ Error: ${e.message}`);
        process.exit(1);
    }
}
main();