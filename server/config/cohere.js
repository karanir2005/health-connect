const { CohereClient } = require('cohere-ai');

let cohere = null;

if (process.env.COHERE_API_KEY) {
  try {
    // Initialize the Cohere client with your API key
    cohere = new CohereClient({
      token: process.env.COHERE_API_KEY,
    });

    // Test the connection
    cohere.chat({
      message: 'test',
      model: 'command-light',
    }).catch(error => {
      console.error('Error initializing Cohere client:', error);
    });
  } catch (error) {
    console.error('Error creating Cohere client:', error);
  }
} else {
  console.warn('COHERE_API_KEY is not defined in environment variables - AI features will be disabled');
}

module.exports = cohere; 