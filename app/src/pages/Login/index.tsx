import { Link } from "react-router-dom";
import { useUser } from "../../contexts/userContext";
import PasswordInput from "../../components/PasswordInput";

const Login = () => {
  const { email, setEmail, login, password, setPassword } = useUser();
  return (
    <div className="flex flex-col items-center justify-center min-h-full p-6 bg-[#0a0a0a]">
      <div className="w-full max-w-sm space-y-8">
        <header className="text-center space-y-2">
          <h1 className="text-4xl font-black text-white tracking-tighter italic">
            VINYLS<span className="text-[#10b981]">ADDICT</span>
          </h1>
          <h2 className="text-gray-400 text-sm font-medium">
            Content de te revoir ! Connecte-toi.
          </h2>
        </header>

        <form onSubmit={login} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="identifier" className="text-xs font-bold uppercase tracking-widest text-gray-500 ml-1">
              Email ou nom d'utilisateur
            </label>
            <input
              id="identifier"
              type="text"
              name="identifier"
              placeholder="vinyls@addict.com ou ton_username"
              value={email}
              autoComplete="username"
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:outline-none focus:border-[#10b981] transition-all placeholder:text-gray-600"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="text-xs font-bold uppercase tracking-widest text-gray-500 ml-1">
              Mot de passe
            </label>
            <PasswordInput
              id="password"
              name="password"
              placeholder="••••••••"
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:outline-none focus:border-[#10b981] transition-all placeholder:text-gray-600"
            />
          </div>

          <div className="text-right">
            <Link
              to="/forgot-password"
              className="text-xs text-gray-400 hover:text-primary transition-colors"
            >
              Mot de passe oublié ?
            </Link>
          </div>

          <div className="flex flex-col gap-3 pt-4">
            <button
              type="submit"
              className="w-full bg-primary text-gray-950 font-black py-4 rounded-2xl hover:bg-amber-400 active:scale-95 transition-all shadow-xl shadow-[#10b981]/10"
            >
              SE CONNECTER
            </button>

            <Link
              to={"/"}
              onClick={() => {
                setEmail("");
                setPassword("");
              }}
              className="w-full py-4 text-center text-gray-500 font-bold hover:text-white transition-colors"
            >
              Retour au catalogue
            </Link>
          </div>
        </form>

        <footer className="text-center pt-6 space-y-2">
          <Link
            to={"/signup"}
            className="block text-sm text-gray-400 hover:text-primary transition-colors"
          >
            Pas encore de compte ?{" "}
            <span className="font-bold underline">Inscris-toi !</span>
          </Link>
          <Link
            to="/mentions-legales"
            className="block mt-4 text-xs text-gray-600 hover:text-gray-400 transition-colors"
          >
            Mentions légales
          </Link>
          <Link
            to="/cgu"
            className="block mt-2 text-xs text-gray-500 hover:text-primary transition-colors"
          >
            Conditions Générales d'Utilisation
          </Link>
        </footer>
      </div>
    </div>
  );
};

export default Login;
