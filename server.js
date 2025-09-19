const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');

// Load environment variables from .env file
dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Error: Supabase credentials are not set in the .env file.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Middleware to check for authentication.
 * This is a simple example. For production, you'd use a robust JWT verification.
 */
const authenticate = async (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No authorization token provided.' });
  }

  try {
    const { data: { user } } = await supabase.auth.getUser(token);
    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Authentication failed.' });
  }
};

// --- Authentication Endpoints ---

/**
 * POST /api/auth/signup
 * Creates a new user with an email and password.
 */
app.post('/api/auth/signup', async (req, res) => {
  const { email, password } = req.body;
  try {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      return res.status(400).json({ error: error.message });
    }
    res.status(201).json({ message: 'User created successfully. Please check your email to confirm your account.', user: data.user });
  } catch (error) {
    console.error('Error during sign up:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * POST /api/auth/signin
 * Authenticates a user with an email and password.
 */
app.post('/api/auth/signin', async (req, res) => {
  const { email, password } = req.body;
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return res.status(401).json({ error: error.message });
    }
    res.status(200).json({ message: 'Signed in successfully.', session: data.session });
  } catch (error) {
    console.error('Error during sign in:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// --- API Endpoints ---

/**
 * GET /api/audiobooks
 * Fetches a list of all audiobooks.
 */
app.get('/api/audiobooks', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('audiobooks') // Assuming your table is named 'audiobooks'
      .select('*');

    if (error) throw error;
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching audiobooks:', error);
    res.status(500).json({ error: 'Failed to fetch audiobooks.' });
  }
});

/**
 * GET /api/audiobooks/:id
 * Fetches a single audiobook by its ID.
 */
app.get('/api/audiobooks/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { data, error } = await supabase
      .from('audiobooks')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ error: 'Audiobook not found.' });
    }
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching audiobook:', error);
    res.status(500).json({ error: 'Failed to fetch audiobook.' });
  }
});

/**
 * POST /api/audiobooks
 * Creates a new audiobook. Requires authentication.
 */
app.post('/api/audiobooks', authenticate, async (req, res) => {
  const { title, author, narrator, description, cover_image_url } = req.body;
  try {
    const { data, error } = await supabase
      .from('audiobooks')
      .insert({ title, author, narrator, description, cover_image_url, user_id: req.user.id });

    if (error) throw error;
    res.status(201).json({ message: 'Audiobook created successfully.', data });
  } catch (error) {
    console.error('Error creating audiobook:', error);
    res.status(500).json({ error: 'Failed to create audiobook.' });
  }
});

/**
 * PUT /api/audiobooks/:id
 * Updates an existing audiobook. Requires authentication.
 */
app.put('/api/audiobooks/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  const { title, author, narrator, description, cover_image_url } = req.body;
  try {
    const { data, error } = await supabase
      .from('audiobooks')
      .update({ title, author, narrator, description, cover_image_url })
      .eq('id', id)
      .eq('user_id', req.user.id); // Ensure only the owner can update the book

    if (error) throw error;
    res.status(200).json({ message: 'Audiobook updated successfully.', data });
  } catch (error) {
    console.error('Error updating audiobook:', error);
    res.status(500).json({ error: 'Failed to update audiobook.' });
  }
});

/**
 * DELETE /api/audiobooks/:id
 * Deletes an audiobook. Requires authentication.
 */
app.delete('/api/audiobooks/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  try {
    const { data, error } = await supabase
      .from('audiobooks')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id); // Ensure only the owner can delete the book

    if (error) throw error;
    res.status(200).json({ message: 'Audiobook deleted successfully.', data });
  } catch (error) {
    console.error('Error deleting audiobook:', error);
    res.status(500).json({ error: 'Failed to delete audiobook.' });
  }
});

/**
 * GET /api/profile
 * Fetches the profile of the currently authenticated user.
 * This endpoint requires authentication.
 */
app.get('/api/profile', authenticate, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('profiles') // Assuming your table is named 'profiles'
      .select('*')
      .eq('id', req.user.id)
      .single();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ error: 'User profile not found.' });
    }
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ error: 'Failed to fetch user profile.' });
  }
});

/**
 * POST /api/subscribe
 * Placeholder for a subscription API.
 * This endpoint would typically interact with a payment provider.
 */
app.post('/api/subscribe', authenticate, (req, res) => {
  // Logic to process a payment and update the user's subscription status
  // Example: Check request body for a payment token from Stripe
  // Then, update the user's subscription status in your database

  console.log('User trying to subscribe:', req.user.id);
  res.status(200).json({ message: 'Subscription processed successfully (placeholder).' });
});

// Start the server
app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});
