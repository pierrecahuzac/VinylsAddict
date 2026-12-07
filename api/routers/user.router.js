import { Router } from 'express';
import UserController from '../controllers/user.controller.js';
import PasswordResetController from '../controllers/passwordReset.controller.js';
import { AuthMiddleWare } from '../middleware/auth.middleware.js';
import { AdminMiddleWare } from '../middleware/admin.middleware.js';
const UserRouter = Router();



UserRouter.post('/login',UserController.login);
UserRouter.get('/role',AuthMiddleWare.checkToken, UserController.getUserRole)
UserRouter.post('/logout', UserController.logout);
UserRouter.post('/signup', UserController.signup);
UserRouter.post('/changePassword', AuthMiddleWare.checkToken, UserController.changePassword);
UserRouter.post('/forgot-password', PasswordResetController.forgotPassword);
UserRouter.post('/reset-password', PasswordResetController.resetPassword);
UserRouter.get('/checkToken', AuthMiddleWare.checkToken, UserController.checkToken);

UserRouter.get('/albums', AuthMiddleWare.checkToken, UserController.getAllUserAlbums);
UserRouter.get('/albums/:id', AuthMiddleWare.checkToken, UserController.getOneUserAlbum);
UserRouter.get('/albums/check/:id', AuthMiddleWare.checkToken, UserController.checkAlbumInCollection);

UserRouter.delete('/me', AuthMiddleWare.checkToken, UserController.deleteAccount);

UserRouter.get('/stats', AuthMiddleWare.checkToken, AdminMiddleWare.requireAdmin, UserController.getAdminStats);
UserRouter.get('/', AuthMiddleWare.checkToken, AdminMiddleWare.requireAdmin, UserController.getAllUsers);
UserRouter.get('/:id', AuthMiddleWare.checkToken, AdminMiddleWare.requireAdmin, UserController.getById);
UserRouter.put('/:id/status', AuthMiddleWare.checkToken, AdminMiddleWare.requireAdmin, UserController.changeAuthorizationToConnect);
UserRouter.put('/:id/role', AuthMiddleWare.checkToken, AdminMiddleWare.requireAdmin, UserController.changeUserRole);
UserRouter.delete('/:id', AuthMiddleWare.checkToken, AdminMiddleWare.requireAdmin, UserController.adminDeleteUser);



export default UserRouter;