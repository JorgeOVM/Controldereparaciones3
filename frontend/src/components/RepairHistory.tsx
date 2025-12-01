import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Search, Eye, Calendar, User, Wrench, UserCheck, Pencil } from 'lucide-react'; // Añadimos Pencil
import { Repair, Owner } from '../types/repair';
import { RepairDetails } from './RepairDetails';
import { exportRepairToPDF } from '../utils/exportRepairToPDF';

// Definimos la prop onEdit
interface RepairHistoryProps {
  onEdit: (repairId: string) => void;
}

export function RepairHistory({ onEdit }: RepairHistoryProps) {
  const [repairs, setRepairs] = useState<Repair[]>([]);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredRepairs, setFilteredRepairs] = useState<Repair[]>([]);
  const [selectedRepair, setSelectedRepair] = useState<Repair | null>(null);

  //CARGAR REPARACION EN FORMULARIO DE EDICIÓN
  

  // Cargar reparaciones desde el backend
  const loadRepairs = async () => {
    try {
      const res = await fetch('http://localhost:5000/repairs');
      const data: Repair[] = await res.json();

      // Normalizar campos para evitar undefined
      const normalized = data.map(r => ({
        ...r,
        vehicle: r.vehicle || {},
        owner: r.owner || null,
      }));

      setRepairs(normalized);
      setFilteredRepairs(normalized);

      // Extraer propietarios únicos
      const ownersFromRepairs = Array.from(
        new Map(normalized.map(r => [r.vehicle.ownerId, r.owner])).values()
      ).filter(Boolean) as Owner[];
      setOwners(ownersFromRepairs);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadRepairs();
  }, []);

  // Búsqueda en reparaciones y propietarios
  useEffect(() => {
    if (searchQuery.trim()) {
      const lowerQuery = searchQuery.toLowerCase();
      const filtered = repairs.filter(r => {
        const owner = r.owner;
        return (
          r.vehicle?.plate?.toLowerCase().includes(lowerQuery) ||
          r.vehicle?.brand?.toLowerCase().includes(lowerQuery) ||
          r.vehicle?.model?.toLowerCase().includes(lowerQuery) ||
          r.vehicle?.bin?.toLowerCase().includes(lowerQuery) ||
          owner?.name?.toLowerCase().includes(lowerQuery) ||
          owner?.cedula?.toLowerCase().includes(lowerQuery) ||
          owner?.phone?.toLowerCase().includes(lowerQuery)
        );
      });
      setFilteredRepairs(filtered);
    } else {
      setFilteredRepairs(repairs);
    }
  }, [searchQuery, repairs]);

  const getOwnerByRepair = (repair: Repair): Owner | null => {
    return owners.find(owner => owner.id === repair.vehicle.ownerId) || null;
  };

  const getStatusBadge = (status: Repair['status']) => {
    switch (status) {
      case 'in-progress':
        return <Badge variant="secondary">En Proceso</Badge>;
      case 'completed':
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Completado</Badge>;
      case 'cancelled':
        return <Badge variant="destructive">Cancelado</Badge>;
      default:
        return <Badge variant="outline">Desconocido</Badge>;
    }
  };

  const formatDate = (date?: Date | string) => {
    if (!date) return 'En proceso';
    const d = typeof date === 'string' ? new Date(date) : date;
    return new Intl.DateTimeFormat('es-ES', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  };

  // Exportar PDF de todas las reparaciones
  useEffect(() => {
    const handler = () => {
      if (!repairs.length) return;
      import('jspdf').then(({ jsPDF }) => {
        const doc = new jsPDF();
        doc.setFontSize(14);
        doc.text('Historial de Reparaciones', 10, 10);
        let y = 20;
        doc.setFontSize(10);

        repairs.forEach(r => {
          const owner = getOwnerByRepair(r);
          doc.text(`Vehículo: ${r.vehicle.brand || 'N/A'} ${r.vehicle.model || 'N/A'} (${r.vehicle.year || 'N/A'})`, 10, y); y+=6;
          doc.text(`Patente: ${r.vehicle.plate || 'N/A'} | Propietario: ${owner?.name || 'No disponible'} | Técnico: ${r.technician || 'N/A'}`, 10, y); y+=6;
          doc.text(`Estado: ${r.status} | Ingreso: ${formatDate(r.entryDate)} | Salida: ${formatDate(r.exitDate)}`, 10, y); y+=6;
          doc.text(`Problema: ${r.problem || 'Sin problema registrado'}`, 10, y); y+=6;
          doc.text(`Solución: ${r.solution || 'Sin solución registrada'}`, 10, y); y+=6;
          doc.text(`Notas: ${r.notes || 'Sin notas'}`, 10, y); y+=10;
          if (y > 270) { doc.addPage(); y = 20; }
        });

        doc.save('historial_reparaciones.pdf');
      });
    };

    window.addEventListener('exportAllRepairsPDF', handler);
    return () => window.removeEventListener('exportAllRepairsPDF', handler);
  }, [repairs, owners]);

  return (
    <div className="space-y-6">
      {/* Header con búsqueda */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wrench className="size-5" />
            Historial de Reparaciones
          </CardTitle>
          <CardDescription>
            Consulte todas las reparaciones registradas. Busque por patente, marca, modelo, VIN/BIN, nombre del propietario, cédula o teléfono.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por patente, marca, modelo, VIN/BIN, nombre, cédula o teléfono..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Tabla de reparaciones */}
      <Card>
        <CardContent className="p-0">
          {filteredRepairs.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              {searchQuery ? 
                'No se encontraron reparaciones que coincidan con la búsqueda.' :
                'No hay reparaciones registradas aún.'
              }
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vehículo</TableHead>
                  <TableHead>Patente</TableHead>
                  <TableHead>Propietario</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Técnico</TableHead>
                  <TableHead>Fecha Ingreso</TableHead>
                  <TableHead>Fecha Salida</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRepairs.map(r => {
                  const owner = getOwnerByRepair(r);
                  return (
                    <TableRow key={r.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {r.vehicle.brand || 'N/A'} {r.vehicle.model || 'N/A'}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {r.vehicle.year || 'N/A'}
                            {r.vehicle.color ? ` • ${r.vehicle.color}` : ''}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono">{r.vehicle.plate || 'N/A'}</TableCell>
                      <TableCell>
                        {owner ? (
                          <div>
                            <div className="flex items-center gap-2">
                              <UserCheck className="size-4 text-muted-foreground" />
                              <span className="font-medium">{owner.name}</span>
                            </div>
                            <div className="text-sm text-muted-foreground">{owner.phone}</div>
                          </div>
                        ) : <span className="text-sm text-muted-foreground">No disponible</span>}
                      </TableCell>
                      <TableCell>{getStatusBadge(r.status)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="size-4 text-muted-foreground" />
                          {r.technician || 'N/A'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="size-4 text-muted-foreground" />
                          <span className="text-sm">{formatDate(r.entryDate)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="size-4 text-muted-foreground" />
                          <span className="text-sm">{formatDate(r.exitDate)}</span>
                        </div>
                      </TableCell>
                      
                      {/* Celdas de Acciones: Añadimos flex-col para apilar los botones */}
                      <TableCell className="flex flex-col gap-2">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button disabled
                              variant="outline" 
                              size="sm"
                              onClick={() => setSelectedRepair(r)}
                            >
                              <Eye className="size-4 mr-2" />
                              Ver Detalles
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="w-full max-w-6xl max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                              <DialogTitle>Detalles de Reparación - {r.vehicle.plate || 'N/A'}</DialogTitle>
                            </DialogHeader>
                            {selectedRepair && (
                              <RepairDetails repair={selectedRepair} onUpdate={loadRepairs} />
                            )}
                          </DialogContent>
                        </Dialog>
                        
                        {/* BOTÓN EDITAR (MODIFICADO) */}
                        <Button
                          variant="default" // Usamos default para destacarlo
                          size="sm"
                          onClick={() => {
                            // 💡 AÑADIMOS console.log AQUÍ PARA IMPRIMIR LOS DATOS
                            console.log('Datos de la Reparación para Editar:', r);
                            onEdit(r.id); // Llama a la prop onEdit
                          }}
                        >
                          <Pencil className="size-4 mr-2" />
                          Editar
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => exportRepairToPDF(r, owner)}
                        >
                          Exportar PDF
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Estadísticas rápidas */}
      {repairs.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Reparaciones</p>
                  <p className="text-2xl">{repairs.length}</p>
                </div>
                <Wrench className="size-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">En Proceso</p>
                  <p className="text-2xl">{repairs.filter(r => r.status === 'in-progress').length}</p>
                </div>
                <Badge variant="secondary" className="text-lg p-2">⏳</Badge>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Completadas</p>
                  <p className="text-2xl">{repairs.filter(r => r.status === 'completed').length}</p>
                </div>
                <Badge className="bg-green-100 text-green-800 text-lg p-2">✓</Badge>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Propietarios</p>
                  <p className="text-2xl">{owners.length}</p>
                </div>
                <UserCheck className="size-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}