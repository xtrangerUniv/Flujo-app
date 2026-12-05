import React from 'react';
import { Dialog, Box, IconButton } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { X } from 'lucide-react';
import { useUi } from '../common/useUi';

export const VisorFotoModal: React.FC = () => {
  const { fotoAmpliadaUrl, cerrarFotoAmpliada } = useUi();

  return (
    <Dialog
      open={Boolean(fotoAmpliadaUrl)}
      onClose={cerrarFotoAmpliada}
      maxWidth="md"
      slotProps={{
        paper: {
          sx: {
            bgcolor: 'transparent',
            border: 'none',
            boxShadow: 'none',
            overflow: 'visible',
          },
        },
      }}
    >
      <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
        <IconButton
          onClick={cerrarFotoAmpliada}
          aria-label="Cerrar vista ampliada"
          sx={{
            position: 'absolute',
            top: -44,
            right: 0,
            bgcolor: (theme) => alpha(theme.palette.common.white, 0.2),
            color: 'common.white',
            '&:hover': {
              bgcolor: (theme) => alpha(theme.palette.common.white, 0.32),
            },
          }}
        >
          <X size={20} />
        </IconButton>

        {fotoAmpliadaUrl && (
          <Box
            component="img"
            src={fotoAmpliadaUrl}
            alt="Factura ampliada"
            sx={{
              maxWidth: '90vw',
              maxHeight: '82vh',
              objectFit: 'contain',
              borderRadius: 1.5,
              bgcolor: 'background.paper',
              boxShadow: 8,
            }}
          />
        )}
      </Box>
    </Dialog>
  );
};
