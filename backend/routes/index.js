const express = require('express');
const authenticateUser = require("../middleware/authenticateUser")
const optionalAuth = require("../middleware/optionalAuth")
const { requireAdmin, requireAdminIfFullGuesses } = require("../middleware/requireAdmin")
const { authLimiter, guessLimiter, adminProxyLimiter } = require("../middleware/rateLimit")
const { getBoxOfficeData } = require('../controllers/boxOfficeController');
const { getRottenTomatoesScore } = require('../controllers/rottenTomatoesController');
const {
    getMovieSearch,
    getMovieDetails,
    getAdminMovieDetails,
    saveMovieDetails,
    updateMovie,
    deleteMovieFromDB,
    getSavedMovies,
    updateAllMovies,
    getMovieBoxOffice,
    refreshMovieBoxOffice,
    refreshMovieInternationalBoxOffice,
    getMovieRunPhases,
} = require('../controllers/movies');
const {
    postGuess,
    getGuessFromId,
    getGuessesForUser,
    getAllGuessesForMovie
} = require('../controllers/guesses');
const {
    saveUser,
    recoverAccount,
    getUserProfile,
    postFollowUser,
    deleteUnfollowUser,
    getIsFollowing,
    postConnectUsers,
    getUserByCode,
    postFollowByCode,
    deleteFollowByCode,
    getMyFollowing,
    getGuessesByCode,
    getMe,
} = require('../controllers/usersController');
const {
    getCategories,
    getCategory,
    postCategory,
    putCategory,
    putCategoryOrder,
    removeCategory,
    putCategoryMovies,
    getLobby,
    getMovieCompGroups,
    putMovieCompGroups,
    getMovieCategoryMemberships,
    putMovieCategoryMemberships,
    getMovieBorrowedCategories,
    putMovieBorrowedCategories,
} = require('../controllers/categories');
const { getAdminStats, getAdminJobRuns } = require('../controllers/adminStats');
const { getMovieOpenGraph, getFollowOpenGraph } = require('../controllers/openGraph');

const router = express.Router();

router.get('/box-office', authenticateUser, requireAdmin, adminProxyLimiter, getBoxOfficeData);
router.get('/rotten-tomatoes', authenticateUser, requireAdmin, adminProxyLimiter, getRottenTomatoesScore);
router.get('/search-movies', authenticateUser, requireAdmin, adminProxyLimiter, getMovieSearch);
router.get('/og/movie/:tmdbID', getMovieOpenGraph);
router.get('/og/follow/:code', getFollowOpenGraph);
router.get('/movie', getMovieDetails);
router.get('/admin/movie', authenticateUser, requireAdmin, adminProxyLimiter, getAdminMovieDetails);
router.post('/movie/save', authenticateUser, requireAdmin, saveMovieDetails);
router.put('/movie/:tmdbID', authenticateUser, requireAdmin, updateMovie);
router.delete('/movie/delete', authenticateUser, requireAdmin, deleteMovieFromDB);
router.get('/all-movies', getSavedMovies);
router.post('/refresh-movies', authenticateUser, requireAdmin, updateAllMovies);
router.get('/lobby', getLobby);
router.get('/admin/stats', authenticateUser, requireAdmin, getAdminStats);
router.get('/admin/job-runs', authenticateUser, requireAdmin, getAdminJobRuns);
router.get('/categories', getCategories);
router.post('/categories', authenticateUser, requireAdmin, postCategory);
router.put('/categories/reorder', authenticateUser, requireAdmin, putCategoryOrder);
router.get('/categories/:id', getCategory);
router.put('/categories/:id', authenticateUser, requireAdmin, putCategory);
router.delete('/categories/:id', authenticateUser, requireAdmin, removeCategory);
router.put('/categories/:id/movies', authenticateUser, requireAdmin, putCategoryMovies);
router.get('/movies/:movieId/comp-groups', getMovieCompGroups);
router.put('/movies/:movieId/comp-groups', authenticateUser, requireAdmin, putMovieCompGroups);
router.get('/movies/:movieId/categories', getMovieCategoryMemberships);
router.put('/movies/:movieId/categories', authenticateUser, requireAdmin, putMovieCategoryMemberships);
router.get('/movies/:movieId/borrowed-categories', getMovieBorrowedCategories);
router.put('/movies/:movieId/borrowed-categories', authenticateUser, requireAdmin, putMovieBorrowedCategories);
router.get('/movies/run-phases', getMovieRunPhases);
router.get('/movies/:movieId/box-office', getMovieBoxOffice);
router.post('/movies/:movieId/box-office/refresh', authenticateUser, requireAdmin, refreshMovieBoxOffice);
router.post('/movies/:movieId/box-office/international/refresh', authenticateUser, requireAdmin, refreshMovieInternationalBoxOffice);
router.post('/guess', authenticateUser, guessLimiter, postGuess);
router.get('/guess/id/:guess_id', getGuessFromId);
router.get('/guesses/movie_id/:movie_id', optionalAuth, requireAdminIfFullGuesses, getAllGuessesForMovie);
router.get('/guesses', authenticateUser, getGuessesForUser);
router.post('/users/save', authLimiter, saveUser);
router.post('/users/recover', authLimiter, recoverAccount);
router.get('/users/me', authenticateUser, getMe);
router.get('/users/me/following', authenticateUser, getMyFollowing);
router.get('/users/code/:code', optionalAuth, getUserByCode);
router.get('/users/code/:code/guesses', authenticateUser, getGuessesByCode);
router.post('/users/code/:code/follow', authenticateUser, postFollowByCode);
router.delete('/users/code/:code/follow', authenticateUser, deleteFollowByCode);
router.get('/users/:id', getUserProfile);
router.post('/users/:id/follow', authenticateUser, postFollowUser);
router.delete('/users/:id/follow', authenticateUser, deleteUnfollowUser);
router.get('/users/:id/is-following', authenticateUser, getIsFollowing);
router.post('/users/connect', authenticateUser, postConnectUsers);

module.exports = router;
