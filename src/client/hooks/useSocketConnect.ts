import { useEffect } from 'react';
import { useAppDispatch } from '../store/hooks';
import { socketConnect, socketDisconnect } from '../store/socketActions';

/** Connects + joins on mount, disconnects on unmount. The middleware does the socket work. */
export const useSocketConnect = (room: string | undefined, name: string | undefined): void => {
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!room || !name) return undefined;
    dispatch(socketConnect({ room, name }));
    return () => {
      dispatch(socketDisconnect());
    };
  }, [room, name, dispatch]);
};
