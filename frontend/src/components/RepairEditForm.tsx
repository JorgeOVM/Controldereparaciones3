import React, { useState, useEffect, forwardRef } from 'react';
// --- Componentes de UI (shadcn/ui) ---
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Badge } from './ui/badge';
import { Button as OriginalButton } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
// --- Iconos ---
import {
  Car,
  Calendar,
  User,
  Package,
  FileImage,
  Edit,
  Save,
  X,
  Plus,
  Trash2,
  Clock,
  UserCheck,
  DollarSign // Incluido del ejemplo anterior, útil para costos
} from 'lucide-react';
// --- Tipos y Utilidades ---
import { Repair, Supply, Evidence, Owner } from '../types/repair';
import { updateRepair } from '../utils/storage'; // Se asume que esta función existe
import { toast } from 'sonner@2.0.3'; // Se asume que esta librería existe
import { ImageWithFallback } from './figma/ImageWithFallback'; // Se asume que este componente existe

// 🔹 ForwardRef para Button (Mantener la exportación para el uso de UI)
export const Button = forwardRef<HTMLButtonElement, React.ComponentProps<typeof OriginalButton>>(
  (props, ref) => <OriginalButton ref={ref} {...props} />
);

//////////////////////////////////////////////////////////////////////////////////////////////////////
// Tipos mínimos necesarios para la carga de datos
interface Vehicle {
  plate: string;
  brand: string;
  model: string;
  year: number;
  ownerId?: string;
  bin?: string;
  color?: string;
}

interface Supply {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  cost?: number;
}

interface Evidence {
  id: string;
  type: string;
  url: string;
  description: string;
  uploadedAt: Date | string;
}

interface Owner {
  id: string;
  name: string;
  cedula: string;
  phone: string;
  address: string;
}

interface Repair {
  id: string;
  vehicle: Vehicle;
  owner?: Owner | null;
  problem: string;
  solution?: string | null;
  technician: string;
  status: 'in-progress' | 'completed' | 'cancelled';
  entryDate: Date | string;
  exitDate?: Date | string | null;
  createdAt: Date | string;
  updatedAt?: Date | string;
  notes?: string | null;
  supplies: Supply[];
  evidences: Evidence[];
}
//////////////////////////////////////////////////////////////////////////////////////////////

interface RepairDetailsProps {
  repair: Repair;
  owners: Owner[];
  onUpdate?: () => void;
}

// ⭐ EL COMPONENTE RECREADO CON LA INTERFAZ DE DETALLES Y EDICIÓN ⭐
export function RepairEditForm({ repair, owners, onUpdate }: RepairDetailsProps) {
  // -------------------------------
  // 🔹 Estado para almacenar todas las reparaciones (Mantenido para la carga)
  // -------------------------------
  const [repairs, setRepairs] = useState<Repair[]>([]);

  // -------------------------------
  // 🔹 Estados
  // -------------------------------
  const [isEditing, setIsEditing] = useState(false);


        const [editedRepair, setEditedRepair] = useState<Repair>(() => {
            // Usar una reparación vacía si la prop no está definida
            const defaultRepair: Repair = { 
                id: 0, 
                technician: '', 
                problem: '', 
                status: 'in-progress', 
                entryDate: new Date().toISOString(),
                createdAt: new Date().toISOString(),
                vehicle: { id: 0, plate: '', brand: '', model: '', year: 0, ownerId: 0 },
                supplies: [],
                evidences: []
            };
            
            // Si la prop repair existe, usarla; si no, usar el default vacío.
            const initialRepair = repair || defaultRepair;
            
            return {
            ...initialRepair,
            supplies: initialRepair.supplies || [],
            evidences: initialRepair.evidences || []
            };
        });


  const [owner, setOwner] = useState<Owner | null>(null);

  const [newSupply, setNewSupply] = useState<{ name: string; quantity: number; unit: string; cost?: number }>({
    name: '', quantity: 1, unit: '', cost: 0
  });

  const [newEvidence, setNewEvidence] = useState<{ url: string; description: string }>({ url: '', description: '' });

///////////////////////////////////////////////////////////////////////////  
  // -------------------------------
  // 🔹 Función que carga reparaciones desde el backend
  // -------------------------------
  const loadRepairs = async () => {
    try {
      // 🚨 La URL del endpoint de la BD real
      const res = await fetch('http://localhost:5000/repairs');
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      
      const data: Repair[] = await res.json();

      // Normalización de datos (como estaba en el original)
      const normalized = data.map(r => ({
        ...r,
        vehicle: r.vehicle || {},
        owner: r.owner || null,
        supplies: r.supplies || [],
        evidences: r.evidences || []
      }));

      setRepairs(normalized);
      
      // 🎯 MUESTRA LOS DATOS CARGADOS DE LA BD EN CONSOLA
      console.log('----------------------------------------------------');
      console.log('✅ DATOS DE REPARACIONES CARGADOS DESDE LA BD (JSON):');
      console.log(normalized);
      console.log('----------------------------------------------------');

    } catch (err) {
      console.error('❌ Error cargando reparaciones:', err);
    }
  };

  // -------------------------------
  // 🔹 useEffect para cargar los datos al montar
  // -------------------------------
  useEffect(() => {
    loadRepairs();
  }, []);

  // -------------------------------
  // 🔹 Eliminamos todo el Renderizado del Componente
  // -------------------------------
  // Retornar null para no renderizar nada en la interfaz
  //return null;

///////////////////////////////////////////////////////////////////////////

  // -------------------------------
  // 🔹 useEffect (Sincronización de props y búsqueda de propietario)
  // -------------------------------
  useEffect(() => {
    if (!Array.isArray(owners)) {
      setOwner(null);
      return;
    }

    // Resetear editedRepair al repair original y salir del modo edición
    setEditedRepair({
      ...repair,
      supplies: repair.supplies || [],
      evidences: repair.evidences || []
    });
    setIsEditing(false);

    // Buscar el propietario del vehículo
    const vehicleOwner = owners.find(o => o.id === repair.vehicle.ownerId);
    setOwner(vehicleOwner || null);
  }, [repair, owners]);
  
  // La reparación actual a mostrar (original o editada)
  // ANTES (Causa el error si repair es undefined y isEditing es false):
  // const currentRepair = isEditing ? editedRepair : repair;

  // DESPUÉS (SIEMPRE utiliza el estado local 'editedRepair' o el repair original como fallback)
  const currentRepair = editedRepair;

  // -------------------------------
  // 🔹 Funciones de Utilidad y Formato
  // -------------------------------

  const formatDate = (date?: Date | string | null) => {
    if (!date) return 'N/A';
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return 'N/A';
    return new Intl.DateTimeFormat('es-ES', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  };
  
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(amount);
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

  // -------------------------------
// 🔹 Lógica de Guardado (Save)
// -------------------------------
  const handleSave = async () => { // 👈 HACER ASÍNCRONA
    // Asegurar que las fechas se guarden como ISO strings
    const entryDateString = editedRepair.entryDate instanceof Date
      ? editedRepair.entryDate.toISOString()
      : editedRepair.entryDate;

    const exitDateString = editedRepair.exitDate instanceof Date
      ? editedRepair.exitDate.toISOString()
      : editedRepair.exitDate;

    const updated: Repair = {
      ...editedRepair,
      // Aseguramos que la ID sea tipo string si la API lo requiere, o number si no
      id: String(editedRepair.id), 
      entryDate: entryDateString,
      exitDate: exitDateString,
      updatedAt: new Date().toISOString()
    };

    try {
      // 🚨 NUEVA LLAMADA A LA API PARA ACTUALIZAR EL REGISTRO
      const res = await fetch(`http://localhost:5000/repairs/${updated.id}`, {
        method: 'PUT', // O 'PATCH' si solo quieres enviar los campos cambiados
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updated),
      });

      if (!res.ok) {
        // Manejar errores de respuesta HTTP (ej. 404, 500)
        throw new Error(`Error al guardar: ${res.status} ${res.statusText}`);
      }

      // Opcional: Recibir y usar los datos actualizados del servidor
      const result = await res.json();
      console.log('✅ Reparación actualizada en el servidor:', result);

      setIsEditing(false);
      toast.success(`Reparación #${updated.id} actualizada exitosamente`);
      
      // 🎯 Cargar de nuevo la lista y/o recargar los datos del formulario si es necesario
      loadRepairs(); // 👈 Recargar la lista de reparaciones después de la actualización
      onUpdate?.();
    
    } catch (error) {
      console.error('❌ Error al actualizar la reparación:', error);
      toast.error('Fallo al guardar la reparación.');
    }
  };

  // -------------------------------
  // 🔹 Lógica de Insumos (Supplies)
  // -------------------------------
  const addSupply = () => {
    if (!newSupply.name || !newSupply.unit || newSupply.quantity <= 0) return;
    const supply: Supply = {
      id: Date.now().toString(),
      name: newSupply.name,
      quantity: newSupply.quantity,
      unit: newSupply.unit,
      cost: newSupply.cost || 0
    };
    setEditedRepair({ ...editedRepair, supplies: [...editedRepair.supplies, supply] });
    setNewSupply({ name: '', quantity: 1, unit: '', cost: 0 });
  };

  const removeSupply = (id: string) => {
    setEditedRepair({ ...editedRepair, supplies: editedRepair.supplies.filter(s => s.id !== id) });
  };

  const updateSupply = (id: string, updatedFields: Partial<Supply>) => {
    setEditedRepair(prev => ({
      ...prev,
      supplies: prev.supplies.map(s => s.id === id ? { ...s, ...updatedFields } : s),
    }));
  };
  
  const totalSuppliesCost = currentRepair.supplies?.reduce((sum, s) => sum + (s.cost || 0) * s.quantity, 0) || 0;


  // -------------------------------
  // 🔹 Lógica de Evidencias (Evidences)
  // -------------------------------
  const addEvidence = () => {
    if (!newEvidence.url) return;
    const evidence: Evidence = {
      id: Date.now().toString(),
      type: 'image',
      url: newEvidence.url,
      description: newEvidence.description,
      uploadedAt: new Date()
    };
    setEditedRepair({ ...editedRepair, evidences: [...editedRepair.evidences, evidence] });
    setNewEvidence({ url: '', description: '' });
  };

  const removeEvidence = (id: string) => {
    setEditedRepair({ ...editedRepair, evidences: editedRepair.evidences.filter(e => e.id !== id) });
  };


  // -------------------------------
  // 🔹 Renderizado del Componente (JSX)
  // -------------------------------
  return (
    <div className="space-y-6">
      {/* Header con acciones */}
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold">Reparación #{repair.id}</h2>
          <p className="text-muted-foreground">Creado el {formatDate(repair.createdAt)}</p>
        </div>
        <div className="flex gap-2">
          {isEditing ? (
            <>
              <Button onClick={handleSave} size="sm">
                <Save className="size-4 mr-2" />
                Guardar Cambios
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsEditing(false);
                  // Restaurar el estado editado al repair original
                  setEditedRepair({
                    ...repair,
                    supplies: repair.supplies || [],
                    evidences: repair.evidences || []
                  });
                }}
                size="sm"
              >
                <X className="size-4 mr-2" />
                Cancelar
              </Button>
            </>
          ) : (
            <Button onClick={() => setIsEditing(true)} variant="outline" size="sm">
              <Edit className="size-4 mr-2" />
              Editar Detalles
            </Button>
          )}
        </div>
      </div>

      {/* 1. Información del Propietario */}
      {owner && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="size-5" />
              Información del Propietario
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div><Label>Nombre</Label><p>{owner.name}</p></div>
              <div><Label>Cédula</Label><p className="font-mono">{owner.cedula}</p></div>
              <div><Label>Teléfono</Label><p>{owner.phone}</p></div>
              <div><Label>Dirección</Label><p>{owner.address}</p></div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 2. Información del Vehículo */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Car className="size-5" />
            Información del Vehículo
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><Label>Patente/Placa</Label><p className="font-mono text-lg">{currentRepair.vehicle.plate}</p></div>
            <div><Label>Marca y Modelo</Label><p>{currentRepair.vehicle.brand} {currentRepair.vehicle.model}</p></div>
            <div><Label>Año</Label><p>{currentRepair.vehicle.year}</p></div>
            {currentRepair.vehicle.bin && (<div><Label>VIN/BIN</Label><p className="font-mono">{currentRepair.vehicle.bin}</p></div>)}
            {currentRepair.vehicle.color && (<div><Label>Color</Label><p>{currentRepair.vehicle.color}</p></div>)}
          </div>
        </CardContent>
      </Card>

      {/* 3. Estado y Fechas */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="size-5" />
            Estado y Fechas
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Campo Estado */}
            <div>
              <Label>Estado</Label>
              {isEditing ? (
                <Select
                  value={editedRepair.status}
                  onValueChange={(value) => setEditedRepair({ ...editedRepair, status: value as Repair['status'] })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="in-progress">En Proceso</SelectItem>
                    <SelectItem value="completed">Completado</SelectItem>
                    <SelectItem value="cancelled">Cancelado</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <div className="mt-1">{getStatusBadge(currentRepair.status)}</div>
              )}
            </div>
            {/* Campo Fecha de Ingreso */}
            <div>
              <Label>Fecha de Ingreso</Label>
              <div className="flex items-center gap-2 mt-1">
                <Calendar className="size-4 text-muted-foreground" />
                {isEditing ? (
                  <Input 
                    type="datetime-local" 
                    value={currentRepair.entryDate ? new Date(currentRepair.entryDate).toISOString().slice(0, 16) : ''}
                    onChange={(e) => setEditedRepair({
                      ...editedRepair,
                      // Guardar como objeto Date si hay valor, si no, el valor actual
                      entryDate: e.target.value ? new Date(e.target.value) : currentRepair.entryDate
                    })}
                  />
                ) : (
                  <span>{formatDate(currentRepair.entryDate)}</span>
                )}
              </div>
            </div>
            {/* Campo Fecha de Salida */}
            <div>
              <Label>Fecha de Salida</Label>
              <div className="flex items-center gap-2 mt-1">
                <Calendar className="size-4 text-muted-foreground" />
                {isEditing ? (
                  <Input
                    type="datetime-local"
                    value={currentRepair.exitDate ? new Date(currentRepair.exitDate).toISOString().slice(0, 16) : ''}
                    onChange={(e) => setEditedRepair({
                      ...editedRepair,
                      // Guardar como objeto Date si hay valor, si no, undefined
                      exitDate: e.target.value ? new Date(e.target.value) : undefined
                    })}
                  />
                ) : (
                  <span>{currentRepair.exitDate ? formatDate(currentRepair.exitDate) : 'Pendiente / En proceso'}</span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4. Descripción del Problema y Solución */}
      <Card>
        <CardHeader>
          <CardTitle>Descripción del Problema y Solución</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Problema Reportado */}
          <div>
            <Label>Problema Reportado</Label>
            {isEditing ? (
              <Textarea
                value={editedRepair.problem}
                onChange={(e) => setEditedRepair({ ...editedRepair, problem: e.target.value })}
                rows={3}
              />
            ) : (
              <p className="mt-1 p-3 bg-muted rounded-lg whitespace-pre-wrap">{currentRepair.problem}</p>
            )}
          </div>
          {/* Solución Aplicada */}
          <div>
            <Label>Solución Aplicada</Label>
            {isEditing ? (
              <Textarea
                value={editedRepair.solution || ''}
                onChange={(e) => setEditedRepair({ ...editedRepair, solution: e.target.value })}
                placeholder="Describa la solución aplicada..."
                rows={3}
              />
            ) : (
              <p className="mt-1 p-3 bg-muted rounded-lg whitespace-pre-wrap">{currentRepair.solution || 'No se ha registrado solución aún'}</p>
            )}
          </div>
          {/* Técnico Responsable */}
          <div>
            <Label>Técnico Responsable</Label>
            {isEditing ? (
              <Input
                value={editedRepair.technician}
                onChange={(e) => setEditedRepair({ ...editedRepair, technician: e.target.value })}
              />
            ) : (
              <div className="flex items-center gap-2 mt-1">
                <User className="size-4 text-muted-foreground" />
                <span>{currentRepair.technician}</span>
              </div>
            )}
          </div>
          {/* Notas Adicionales */}
          {currentRepair.notes !== undefined && (
            <div>
              <Label>Notas Adicionales</Label>
              {isEditing ? (
                <Textarea
                  value={editedRepair.notes || ''}
                  onChange={(e) => setEditedRepair({ ...editedRepair, notes: e.target.value })}
                  rows={2}
                />
              ) : (
                <p className="mt-1 p-3 bg-muted rounded-lg whitespace-pre-wrap">{currentRepair.notes || 'No hay notas adicionales'}</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 5. Insumos Utilizados */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="size-5" />
            Insumos Utilizados
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isEditing && (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2 mb-4 p-4 border rounded-lg">
              <Input
                placeholder="Nombre"
                value={newSupply.name}
                onChange={(e) => setNewSupply({ ...newSupply, name: e.target.value })}
              />
              <Input
                type="number"
                placeholder="Cant."
                min="1"
                value={newSupply.quantity}
                onChange={(e) => setNewSupply({ ...newSupply, quantity: parseInt(e.target.value) || 1 })}
              />
              <Input
                placeholder="Unidad"
                value={newSupply.unit}
                onChange={(e) => setNewSupply({ ...newSupply, unit: e.target.value })}
              />
              <Input
                type="number"
                placeholder="Costo ($)"
                value={newSupply.cost}
                onChange={(e) => setNewSupply({ ...newSupply, cost: parseFloat(e.target.value) || 0 })}
              />
              <Button onClick={addSupply} size="sm" disabled={!newSupply.name || newSupply.quantity <= 0 || !newSupply.unit}>
                <Plus className="size-4 mr-2" />
                Agregar
              </Button>
            </div>
          )}

          {currentRepair.supplies?.length === 0 ? (
            <p className="text-muted-foreground">No se han registrado insumos</p>
          ) : (
            <div className="space-y-2">
              {currentRepair.supplies?.map((supply) => (
                <div key={supply.id} className="flex flex-col md:flex-row md:items-center justify-between p-3 bg-muted rounded-lg">
                  {isEditing ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full md:w-3/4">
                      <Input value={supply.name} onChange={(e) => updateSupply(supply.id, { name: e.target.value })} placeholder="Nombre"/>
                      <Input type="number" value={supply.quantity} min="1" onChange={(e) => updateSupply(supply.id, { quantity: parseInt(e.target.value) || 1 })} placeholder="Cant."/>
                      <Input value={supply.unit} onChange={(e) => updateSupply(supply.id, { unit: e.target.value })} placeholder="Unidad"/>
                      <Input type="number" value={supply.cost || 0} onChange={(e) => updateSupply(supply.id, { cost: parseFloat(e.target.value) || 0 })} placeholder="Costo ($)"/>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{supply.quantity} {supply.unit}</Badge>
                      <span>{supply.name}</span>
                    </div>
                  )}

                  <div className="flex items-center mt-2 md:mt-0">
                    <span className="text-sm font-semibold mr-4">
                      {formatCurrency((supply.cost || 0) * supply.quantity)}
                    </span>
                    {isEditing && (
                      <Button variant="ghost" size="sm" onClick={() => removeSupply(supply.id)} className="ml-auto md:ml-0">
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {/* Resumen de Costos */}
          <div className="mt-4 pt-4 border-t border-dashed flex justify-between items-center">
            <span className="font-bold text-lg flex items-center gap-2">
              <DollarSign className="size-5" />
              Costo Total de Insumos:
            </span>
            <span className="font-extrabold text-xl">{formatCurrency(totalSuppliesCost)}</span>
          </div>
        </CardContent>
      </Card>

      {/* 6. Evidencias */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileImage className="size-5" />
            Evidencias
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isEditing && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-4 p-4 bg-muted rounded-lg">
              <Input
                placeholder="URL de la imagen"
                value={newEvidence.url}
                onChange={(e) => setNewEvidence({ ...newEvidence, url: e.target.value })}
              />
              <Input
                placeholder="Descripción"
                value={newEvidence.description}
                onChange={(e) => setNewEvidence({ ...newEvidence, description: e.target.value })}
              />
              <Button onClick={addEvidence} size="sm" disabled={!newEvidence.url}>
                <Plus className="size-4 mr-2" />
                Agregar
              </Button>
            </div>
          )}

          {currentRepair.evidences?.length === 0 ? (
            <p className="text-muted-foreground">No se han agregado evidencias</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentRepair.evidences?.map((evidence) => (
                <div key={evidence.id} className="relative">
                  <div className="aspect-video bg-muted rounded-lg overflow-hidden">
                    {/* Se asume que ImageWithFallback es un componente válido */}
                    <ImageWithFallback
                      src={evidence.url}
                      alt={evidence.description}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="mt-2">
                    <p className="text-sm">{evidence.description}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(evidence.uploadedAt)}</p>
                  </div>
                  {isEditing && (
                    <Button
                      variant="destructive"
                      size="icon" 
                      className="absolute top-2 right-2"
                      onClick={() => removeEvidence(evidence.id)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}