import { createContext } from 'react';
import type UserDTO from '@binaryfrost/snowcms-client/dto/user/UserDTO';

interface UserContextType {
  user: UserDTO
  refresh: () => void
}

export const UserContext = createContext<UserContextType>(null);
