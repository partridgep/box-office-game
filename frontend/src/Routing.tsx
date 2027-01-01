import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import MovieDetailsAdmin from './components/MovieDetailsAdmin/MovieDetailsAdmin';
import MovieDetails from './pages/MovieDetails/MovieDetails';
import { CinemaLobby } from "./pages/MovieSearch/CinemaLobby/CinemaLobby";
import Layout from './components/Layout/Layout';
import FollowInvite from './pages/FollowInvite/FollowInvite';
import Friends from './pages/Friends/Friends';
import FriendGuesses from './pages/Friends/FriendGuesses';
import Guesses from './pages/Guesses/Guesses';
import AdminHome from './pages/Admin/AdminHome';
import CategoryList from './pages/Admin/CategoryList';
import CategoryDetail from './pages/Admin/CategoryDetail';
import MovieCompsAdmin from './pages/Admin/MovieCompsAdmin';
import RequireAdmin from './components/RequireAdmin/RequireAdmin';

export const Routing = () => {
    return (
        <Router>
            <Layout>
                <Routes>
                    <Route path="/" element={<CinemaLobby />} />
                    <Route path="/movie/:id" element={<MovieDetails />} />
                    <Route path="/guesses" element={<Guesses />} />
                    <Route path="/friends" element={<Friends />} />
                    <Route path="/friends/:code" element={<FriendGuesses />} />
                    <Route path="/follow/:code" element={<FollowInvite />} />
                    <Route path="/admin" element={<RequireAdmin><AdminHome /></RequireAdmin>} />
                    <Route path="/admin/movie/:id" element={<RequireAdmin><MovieDetailsAdmin /></RequireAdmin>} />
                    <Route path="/admin/categories" element={<RequireAdmin><CategoryList /></RequireAdmin>} />
                    <Route path="/admin/categories/:id" element={<RequireAdmin><CategoryDetail /></RequireAdmin>} />
                    <Route path="/admin/movies/:tmdbID/comps" element={<RequireAdmin><MovieCompsAdmin /></RequireAdmin>} />
                </Routes>
            </Layout>
        </Router>
    );
}
