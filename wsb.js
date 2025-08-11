const fs = require('fs');
const webscraper = require('./web-scraper-chrome-extension');
const express = require('express');
const bodyParser = require('body-parser');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(bodyParser.json());

const jobs = {}; // Store job results and statuses
const options = {delay: 10, pageLoadDelay: 10, browser: 'headless'} // optional delay, pageLoadDelay and browser
// Function to handle scraping
const scrape = async (sitemap) => {
    try {
        const scraped = await webscraper(sitemap, options);
        return scraped;
    } catch (error) {
        console.error('Scraping error:', error);
        throw error;
    }
};

// CLI path handling
const path = process.argv[2];

if (path) {
    // If a path is provided, read the sitemap from the file
    fs.readFile(path, 'utf8', (err, data) => {
        if (err) {
            console.error('Error reading sitemap file:', err);
            return;
        }

        let sitemap;
        try {
            sitemap = JSON.parse(data);
        } catch (parseError) {
            console.error('Error parsing sitemap JSON:', parseError);
            return;
        }

        scrape(sitemap)
            .then(scraped => {
                console.log(scraped);
            })
            .catch(error => {
                console.error('Error during scraping:', error);
            });
    });
} else {
    // Start API server
    app.post('/scrapeq', async (req, res) => {
        const jobId = uuidv4(); // Generate a unique job ID
        console.log(`Job started with ID: ${jobId}`);

        const sitemap = req.body; // Expecting the sitemap to be sent in the request body
        jobs[jobId] = { status: 'in progress', results: null }; // Initialize job status

        // Start scraping in a separate process
        scrape(sitemap)
            .then(scraped => {
                jobs[jobId].status = 'completed';
                jobs[jobId].results = scraped; // Store results
                console.log(`Job ${jobId} completed.`);
            })
            .catch(error => {
                jobs[jobId].status = 'failed';
                jobs[jobId].error = error.message; // Store error message
                console.error(`Error in job ${jobId}:`, error);
            });

        res.json({ jobId, status: 'job created' });
    });

    app.get('/results/:jobId', (req, res) => {
        const jobId = req.params.jobId;
        const job = jobs[jobId];

        if (job) {
            if (job.status === 'completed') {
                res.json({ jobId, status: 'completed', results: job.results });
            } else {
                res.json({ jobId, status: job.status, message: 'Job is still in progress.' });
            }
        } else {
            res.status(404).json({ message: 'Job not found.' });
        }
   });

    app.get('/reload/:jobId', (req, res) => {
        const jobId = req.params.jobId;
        const job = jobs[jobId];

        if (job) {
            if (job.status === 'completed') {
                res.json({ jobId, status: 'completed', results: job.results });
            } else {
                res.json({ jobId, status: job.status, message: 'Job is still in progress.' });
            }
        } else {
            res.status(404).json({ message: 'Job not found.' });
        }
    });

    app.post('/scrape', async (req, res) => {
        const sitemap = req.body; // Expecting the sitemap to be sent in the request body

        // Start scraping in a separate process
        scrape(sitemap)
            .then(scraped => {
                res.json({ scraped  });
            })
            .catch(error => {
                console.error(`Error:`, error);
            });
    });

    app.listen(3000, () => {
        console.log('API server is running on http://localhost:3000');
    });
}
