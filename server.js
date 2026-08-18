const express = require('express');
const { exec } = require('child_process');
const NodeCache = require('node-cache');
const app = express();
const port = process.env.PORT || 3000;

// Кэш на 6 часов
const urlCache = new NodeCache({ stdTTL: 21600, checkperiod: 600 });

// Функция для автоматической установки yt-dlp при первом запуске (если нет)
function ensureYtDlp(callback) {
  exec('yt-dlp --version', (error) => {
    if (error) {
      console.log('yt-dlp не найден, устанавливаю...');
      exec('pip install yt-dlp', (installErr, stdout, stderr) => {
        if (installErr) {
          console.error('Ошибка установки yt-dlp:', stderr);
          return;
        }
        console.log('yt-dlp установлен');
        callback();
      });
    } else {
      callback();
    }
  });
}

app.get('/audio/:videoId', (req, res) => {
  const videoId = req.params.videoId;
  const cached = urlCache.get(videoId);
  if (cached) {
    return res.json({ url: cached });
  }

  ensureYtDlp(() => {
    const command = `yt-dlp -f bestaudio --get-url "https://www.youtube.com/watch?v=${videoId}"`;
    exec(command, { timeout: 20000 }, (error, stdout, stderr) => {
      if (error) {
        console.error(`Error for ${videoId}: ${stderr}`);
        return res.status(500).json({ error: 'Failed to get audio URL' });
      }
      const url = stdout.trim();
      if (!url) {
        return res.status(500).json({ error: 'Empty URL returned' });
      }
      urlCache.set(videoId, url);
      res.json({ url });
    });
  });
});

app.listen(port, () => {
  console.log(`Audio proxy server running on port ${port}`);
});