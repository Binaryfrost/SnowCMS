import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoadingOverlay } from '@mantine/core';
import UserDTO from '@binaryfrost/snowcms-client/dto/user/UserDTO';
import { UserContext } from './UserContext';
import { getDTO } from '../util/api';

interface Props {
  children: ReactNode
}

export default function UserProvider({ children }: Props) {
  const [user, setUser] = useState<UserDTO>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  async function refresh() {
    setLoading(true);

    const resp = await getDTO('/api/accounts/me', UserDTO);
    if (resp.status === 200) {
      setUser(resp.body);
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    // eslint-disable-next-line react/jsx-no-constructed-context-values
    <UserContext.Provider value={{
      user,
      refresh,
    }}>
      {loading || !user ? (
        <LoadingOverlay visible />
      ) : children}
    </UserContext.Provider>
  );
}
