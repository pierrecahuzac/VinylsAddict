import { Link } from "react-router-dom";
import { useUser } from "../../contexts/userContext";
import PasswordInput from "../../components/PasswordInput";

const Signup = () => {
  const {
    email,
    setEmail,
    signup,
    password,
    setPassword,
    username,
    setUsername,
    passwordConfirmation,
    setPasswordConfirmation,
  } = useUser();

  return (
    <div className="flex flex-col items-center justify-center min-h-full p-6 bg-[#0a0a0a]">
      <div className="w-full max-w-sm space-y-8">
        <header className="text-center space-y-2">
          <h1 className="text-4xl font-black text-white tracking-tighter italic">REJOINS <span className="text-[#10b981]">L'AVENTURE</span></h1>
          <h2 className="text-gray-400 text-sm font-medium">Crée ton compte et commence ta collection.</h2>
        </header>

        <form onSubmit={signup} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="signup-email" className="text-xs font-bold uppercase tracking-widest text-gray-500 ml-1">Email</label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="vinyl@addict.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:outline-none focus:border-[#10b981] transition-all placeholder:text-gray-600"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="signup-username" className="text-xs font-bold uppercase tracking-widest text-gray-500 ml-1">Nom d'utilisateur</label>
            <input
              id="signup-username"
              type="text"
              autoComplete="username"
              placeholder="CrateDigger_99"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:outline-none focus:border-[#10b981] transition-all placeholder:text-gray-600"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="signup-password" className="text-xs font-bold uppercase tracking-widest text-gray-500 ml-1">Mot de passe</label>
            <PasswordInput
              id="signup-password"
              placeholder="••••••••"
              value={password}
              autoComplete="new-password"
              onChange={(e) => setPassword(e.target.value)}
              required
              className="bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:outline-none focus:border-[#10b981] transition-all placeholder:text-gray-600"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="signup-password-confirmation" className="text-xs font-bold uppercase tracking-widest text-gray-500 ml-1">Confirmation</label>
            <PasswordInput
              id="signup-password-confirmation"
              placeholder="••••••••"
              value={passwordConfirmation}
              autoComplete="new-password"
              onChange={(e) => setPasswordConfirmation(e.target.value)}
              required
              className="bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:outline-none focus:border-[#10b981] transition-all placeholder:text-gray-600"
            />
          </div>

          <div className="flex flex-col gap-3 pt-4">
            <button 
              type="submit" 
              className="w-full bg-[#10b981] text-gray-950 font-black py-4 rounded-2xl hover:bg-amber-400 active:scale-95 transition-all shadow-xl shadow-[#10b981]/10"
            >
              CRÉER MON COMPTE
            </button>
            
            <Link
              to={"/"}
              className="w-full py-4 text-center text-gray-500 font-bold hover:text-white transition-colors"
            >
              Annuler
            </Link>
          </div>
        </form>

        <footer className="text-center pt-2 space-y-2">
          <Link to={"/login"} className="block text-sm text-gray-400 hover:text-[#10b981] transition-colors">
            Déjà un compte ? <span className="font-bold underline">Connecte-toi !</span>
          </Link>
          <Link
            to="/mentions-legales"
            className="block text-xs text-gray-500 hover:text-[#10b981] transition-colors"
          >
            Mentions légales
          </Link>
          <Link to="/cgu" className="block text-xs text-gray-500 hover:text-[#10b981] transition-colors">
            Conditions Générales d'Utilisation
          </Link>
        </footer>
      </div>
    </div>
  );
};

export default Signup;
