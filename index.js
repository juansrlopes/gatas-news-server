const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

// alt keys
// 2f07b99e288a4feb80369ef393bcc785

const app = express();
const PORT = process.env.PORT || 8000;
const NEWS_API_KEY = process.env.NEWS_API_KEY;
const NEWS_API_URL = 'https://newsapi.org/v2/everything';

app.use(express.json());
app.use(cors());

const getCelebrities = () => {
  const filePath = path.join(__dirname, 'celebrities.json');
  const data = fs.readFileSync(filePath, 'utf-8');
  const jsonData = JSON.parse(data);
  return jsonData.celebrities || [];
};

const filterDuplicates = (articles) => {
  const seenUrls = new Set();
  return articles.filter(article => {
    if (seenUrls.has(article.url)) {
      return false;
    } else {
      seenUrls.add(article.url);
      return true;
    }
  });
};

// Function to determine if an article is about the celebrity
const isArticleAboutCelebrity = (article, celebrityName) => {
  if (!article) return false;

  const lowerCaseName = celebrityName.toLowerCase();
  const titleContainsName = article.title?.toLowerCase().includes(lowerCaseName);
  const contentContainsName = article.content?.toLowerCase().includes(lowerCaseName);

  // Consider the article if the name is in either the title or content
  return titleContainsName || contentContainsName;
};

app.post('/news', async (req, res) => {
  const { page = 1, celebrityName } = req.body; // Accept celebrityName from request body
  let celebrities = getCelebrities();

  // If a specific celebrity name is provided, use it instead of the predefined list
  if (celebrityName) {
    celebrities = [celebrityName];
  }

  if (celebrities.length === 0) {
    return res.status(400).json({ error: 'No celebrities found in the list.' });
  }

  try {
    console.log('Fetching news articles with API Key:', NEWS_API_KEY);
    
    const promises = celebrities.map(name => {
      return axios.get(NEWS_API_URL, {
        params: {
          q: name,
          apiKey: NEWS_API_KEY,
          sortBy: 'publishedAt',
          language: 'pt',
          pageSize: 50,
          page,
        }
      }).catch(error => {
        console.error(`Error fetching articles for ${name}:`, error.response ? error.response.data : error.message);
        return { data: { articles: [] } };
      });
    });

    const results = await Promise.all(promises);
    let articles = results.flatMap(result => result.data.articles);

    // Filter articles using the less restrictive function
    articles = articles.filter(article => {
      return celebrities.some(celebrity => isArticleAboutCelebrity(article, celebrity));
    });

    articles = filterDuplicates(articles);
    articles.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

    res.json(articles);
  } catch (error) {
    console.error('Error fetching articles:', error.response ? error.response.data : error.message);
    res.status(500).json({ error: 'An error occurred while fetching news articles.' });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
