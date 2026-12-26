import jwt from "jsonwebtoken";

export const AuthMiddleWare = {
  checkToken: (req, res, next) => {
    const token = req.cookies?.va_token;
    if (!token) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }
    try {
      const tokenDecoded = jwt.verify(token, process.env.JWT_SECRET);
      if (!tokenDecoded) {
        return res.status(401).json({
          message: "Unauthorized",
        });
      }
      req.userId = tokenDecoded.userId;
      next();
    } catch (error) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }
  },

  // Lecture silencieuse du token pour une route publique qui a besoin de
  // savoir qui demande (ex. « suis-je le créateur de cet album ? »).
  // Sans token ou token invalide : on continue en anonyme, sans 401.
  optionalToken: (req, res, next) => {
    const token = req.cookies?.va_token;
    if (token) {
      try {
        const tokenDecoded = jwt.verify(token, process.env.JWT_SECRET);
        if (tokenDecoded) req.userId = tokenDecoded.userId;
      } catch {
        // anonyme
      }
    }
    next();
  },
};
