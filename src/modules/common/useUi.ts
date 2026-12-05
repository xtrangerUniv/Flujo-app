import { useContext } from 'react';
import { UiContext } from './uiContext';

export const useUi = () => {
  const context = useContext(UiContext);
  if (!context) throw new Error('useUi debe usarse dentro de UiProvider.');
  return context;
};
