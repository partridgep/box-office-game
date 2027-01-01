const { Movie, User } = require('../models');

const getMovieOpenGraph = async (req, res) => {
  const tmdbID = Number(req.params.tmdbID);
  if (!Number.isInteger(tmdbID) || tmdbID <= 0) {
    return res.status(400).json({ error: 'Valid tmdbID is required' });
  }

  try {
    const movie = await Movie.findOne({
      where: { tmdbID },
      attributes: ['title', 'poster', 'year', 'plot'],
    });
    if (!movie) {
      return res.status(404).json({ error: 'Movie not found' });
    }

    res.json({
      title: movie.title,
      poster: movie.poster || null,
      year: movie.year ?? null,
      plot: movie.plot || null,
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to load movie preview' });
  }
};

const getFollowOpenGraph = async (req, res) => {
  const code = String(req.params.code ?? '').trim().toUpperCase();
  if (!code) {
    return res.status(400).json({ error: 'Friend code is required' });
  }

  try {
    const user = await User.findOne({
      where: { short_id: code },
      attributes: ['name', 'short_id'],
    });
    if (!user) {
      return res.status(404).json({ error: 'No player with that code' });
    }

    res.json({
      name: user.name,
      short_id: user.short_id,
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to load invite preview' });
  }
};

module.exports = { getMovieOpenGraph, getFollowOpenGraph };
