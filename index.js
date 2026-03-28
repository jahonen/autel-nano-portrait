const chokidar = require('chokidar');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const path = require('path');
const fs = require('fs');

ffmpeg.setFfmpegPath(ffmpegPath);

const INPUT_DIR = path.join(__dirname, 'input');
const OUTPUT_DIR = path.join(__dirname, 'output');

// Autel Nano+ records MP4 and MOV (H.264/H.265)
const SUPPORTED_EXTENSIONS = new Set(['.mp4', '.mov', '.MP4', '.MOV']);

// Track files currently being processed to avoid double-triggering
const processing = new Set();

function isSupported(filePath) {
  return SUPPORTED_EXTENSIONS.has(path.extname(filePath));
}

function outputName(inputPath) {
  const base = path.basename(inputPath, path.extname(inputPath));
  return path.join(OUTPUT_DIR, `${base}_reels.mp4`);
}

function waitForFileReady(filePath, callback) {
  // Drones write large files; wait until file size stabilises before processing
  let lastSize = -1;
  const check = () => {
    fs.stat(filePath, (err, stat) => {
      if (err) return setTimeout(check, 1000);
      if (stat.size === lastSize) return callback();
      lastSize = stat.size;
      setTimeout(check, 2000);
    });
  };
  check();
}

function processVideo(inputPath) {
  if (processing.has(inputPath)) return;
  processing.add(inputPath);

  const output = outputName(inputPath);
  const filename = path.basename(inputPath);

  console.log(`\n[→] Processing: ${filename}`);

  waitForFileReady(inputPath, () => {
    ffmpeg(inputPath)
      .outputOptions([
        // Crop: keep full height, take center 9:16 slice, then scale to 1080x1920
        // crop=w:h:x:y  →  w = ih*(9/16), centered horizontally
        '-vf', 'crop=ih*9/16:ih:(iw-ih*9/16)/2:0,scale=1080:1920',
        '-c:v', 'libx264',
        '-profile:v', 'high',
        '-level', '4.2',
        '-crf', '18',          // visually lossless; raise to 23 for smaller files
        '-preset', 'slow',     // better compression, takes longer
        '-pix_fmt', 'yuv420p', // required for Instagram compatibility
        '-c:a', 'aac',
        '-b:a', '192k',
        '-movflags', '+faststart', // web-optimised: moov atom at front
        '-r', '30',            // Instagram Reels cap is 60fps, 30 is safe
      ])
      .output(output)
      .on('start', cmd => console.log(`    ffmpeg: ${cmd}`))
      .on('progress', p => {
        if (p.percent != null) {
          process.stdout.write(`\r    Progress: ${Math.round(p.percent)}%   `);
        }
      })
      .on('end', () => {
        process.stdout.write('\n');
        console.log(`[✓] Done: ${path.basename(output)}`);
        processing.delete(inputPath);
      })
      .on('error', (err) => {
        process.stdout.write('\n');
        console.error(`[✗] Error processing ${filename}: ${err.message}`);
        processing.delete(inputPath);
      })
      .run();
  });
}

// Ensure directories exist
fs.mkdirSync(INPUT_DIR, { recursive: true });
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

console.log('VideoCropper — landscape → Instagram Reels/Stories (9:16)');
console.log(`  Watching: ${INPUT_DIR}`);
console.log(`  Output:   ${OUTPUT_DIR}`);
console.log('  Drop Autel Nano+ footage into the input folder.\n');

chokidar
  .watch(INPUT_DIR, {
    persistent: true,
    ignoreInitial: false,  // process files already in input/ on startup
    awaitWriteFinish: {
      stabilityThreshold: 3000,
      pollInterval: 500,
    },
  })
  .on('add', (filePath) => {
    if (isSupported(filePath)) processVideo(filePath);
  });
