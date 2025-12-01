import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { Alert, AlertDescription } from './ui/alert';
import { Plus, X, User, CheckCircle, AlertCircle } from 'lucide-react';
import { Supply, Owner, Vehicle } from '../types/repair';
import { toast } from 'sonner@2.0.3';

interface RepairFormProps {
  onSuccess?: () => void;
}

export function RepairForm({ onSuccess }: RepairFormProps) {
  const [owner, setOwner] = useState<Partial<Owner>>({
    cedula: '',
    name: '',
    phone: '',
    address: ''
  });

  const [vehicle, setVehicle] = useState<Partial<Vehicle>>({
    plate: '',
    brand: '',
    model: '',
    year: new Date().getFullYear(),
    bin: '',
    color: ''
  });

  const [repairData, setRepairData] = useState({
    problem: '',
    technician: '',
    notes: ''
  });

  const [supplies, setSupplies] = useState<Supply[]>([]);
  const [newSupply, setNewSupply] = useState({ name: '', quantity: 1, unit: '', cost: 0 });

  const [existingOwner, setExistingOwner] = useState(false);
  const [plateSearched, setPlateSearched] = useState(false);

  // 🔍 BUSCAR PROPIETARIO + VEHÍCULO DESDE EL BACKEND
  const searchOwnerByPlate = async (plate: string) => {
    if (!plate) return;

    try {
      const res = await fetch(`http://localhost:5000/vehicles/${plate}`);
      
      setPlateSearched(true);

      if (res.status === 404) {
        setExistingOwner(false);
        setOwner({ cedula: '', name: '', phone: '', address: '' });
        return;
      }

      const data = await res.json();

      setExistingOwner(true);

      // Autocompletar vehicle + owner
      setOwner(data.owner);
      setVehicle(data.vehicle);

      toast.success("Datos cargados automáticamente");

    } catch (error) {
      console.error(error);
      toast.error("Error al buscar vehículo");
    }
  };

  // Efecto para buscar al escribir la placa
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (vehicle.plate && vehicle.plate.length >= 3) {
        searchOwnerByPlate(vehicle.plate);
      }
    }, 500);

    return () => clearTimeout(timeout);
  }, [vehicle.plate]);

  const addSupply = () => {
    if (!newSupply.name || !newSupply.unit) return;

    setSupplies([...supplies, {
      id: Date.now().toString(),
      ...newSupply
    }]);

    setNewSupply({ name: '', quantity: 1, unit: '', cost: 0 });
  };

  const removeSupply = (id: string) => {
    setSupplies(supplies.filter(s => s.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!vehicle.plate || !owner.cedula || !repairData.problem || !repairData.technician) {
      toast.error("Complete todos los campos obligatorios");
      return;
    }

    try {
      const res = await fetch("http://localhost:5000/repairs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner,
          vehicle,
          repairData,
          supplies
        })
      });

      if (!res.ok) throw new Error("Error al guardar reparación");

      toast.success("Reparación registrada correctamente");

      // Reset
      setOwner({ cedula: '', name: '', phone: '', address: '' });
      setVehicle({ plate: '', brand: '', model: '', year: new Date().getFullYear(), bin: '', color: '' });
      setRepairData({ problem: '', technician: '', notes: '' });
      setSupplies([]);
      setExistingOwner(false);
      setPlateSearched(false);

      onSuccess?.();

    } catch (err) {
      console.error(err);
      toast.error("Error al guardar reparación");
    }
  };

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle>Registrar Nueva Reparación</CardTitle>
        <CardDescription>Complete los datos del vehículo, propietario y reparación</CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Vehículo */}
          <div>
            <h3 className="mb-4">Datos del Vehículo</h3>

            {plateSearched && (
              <Alert className="mb-4">
                {existingOwner ? (
                  <>
                    <CheckCircle className="size-4" />
                    <AlertDescription>Vehículo encontrado y cargado automáticamente.</AlertDescription>
                  </>
                ) : (
                  <>
                    <AlertCircle className="size-4" />
                    <AlertDescription>Vehículo nuevo, complete datos del propietario.</AlertDescription>
                  </>
                )}
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <Label>Placa *</Label>
                <Input
                  value={vehicle.plate}
                  onChange={(e) =>
                    setVehicle({ ...vehicle, plate: e.target.value.toUpperCase() })
                  }
                  required
                />
              </div>

              <div>
                <Label>Marca *</Label>
                <Input
                  value={vehicle.brand}
                  onChange={(e) => setVehicle({ ...vehicle, brand: e.target.value })}
                  required
                />
              </div>

              <div>
                <Label>Modelo</Label>
                <Input
                  value={vehicle.model}
                  onChange={(e) => setVehicle({ ...vehicle, model: e.target.value })}
                />
              </div>

              <div>
                <Label>Año</Label>
                <Input
                  type="number"
                  value={vehicle.year}
                  onChange={(e) => setVehicle({ ...vehicle, year: parseInt(e.target.value) })}
                />
              </div>

              <div>
                <Label>VIN/BIN</Label>
                <Input
                  value={vehicle.bin}
                  onChange={(e) => setVehicle({ ...vehicle, bin: e.target.value })}
                />
              </div>

              <div>
                <Label>Color</Label>
                <Input
                  value={vehicle.color}
                  onChange={(e) => setVehicle({ ...vehicle, color: e.target.value })}
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Propietario */}
          <div>
            <h3 className="mb-4 flex items-center gap-2">
              <User className="size-5" />
              Datos del Propietario
              {existingOwner && <Badge variant="secondary">Existente</Badge>}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Cédula *</Label>
                <Input
                  value={owner.cedula}
                  onChange={(e) => setOwner({ ...owner, cedula: e.target.value })}
                  disabled={existingOwner}
                  required
                />
              </div>

              <div>
                <Label>Nombre *</Label>
                <Input
                  value={owner.name}
                  onChange={(e) => setOwner({ ...owner, name: e.target.value })}
                  disabled={existingOwner}
                  required
                />
              </div>

              <div>
                <Label>Teléfono *</Label>
                <Input
                  value={owner.phone}
                  onChange={(e) => setOwner({ ...owner, phone: e.target.value })}
                  disabled={existingOwner}
                  required
                />
              </div>

              <div>
                <Label>Dirección *</Label>
                <Input
                  value={owner.address}
                  onChange={(e) => setOwner({ ...owner, address: e.target.value })}
                  disabled={existingOwner}
                  required
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Reparación */}
          <div>
            <h3 className="mb-4">Datos de la Reparación</h3>

            <div>
              <Label>Problema *</Label>
              <Textarea
                value={repairData.problem}
                onChange={(e) => setRepairData({ ...repairData, problem: e.target.value })}
                required
              />
            </div>

            <div>
              <Label>Técnico *</Label>
              <Input
                value={repairData.technician}
                onChange={(e) => setRepairData({ ...repairData, technician: e.target.value })}
                required
              />
            </div>

            <div>
              <Label>Notas</Label>
              <Textarea
                value={repairData.notes}
                onChange={(e) => setRepairData({ ...repairData, notes: e.target.value })}
              />
            </div>
          </div>

          <Separator />

          {/* Insumos */}
          <div>
            <h3 className="mb-4">Insumos utilizados</h3>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-4">
              <Input
                placeholder="Nombre"
                value={newSupply.name}
                onChange={(e) => setNewSupply({ ...newSupply, name: e.target.value })}
              />
              <Input
                type="number"
                value={newSupply.quantity}
                onChange={(e) => setNewSupply({ ...newSupply, quantity: parseInt(e.target.value) })}
              />
              <Input
                placeholder="Unidad"
                value={newSupply.unit}
                onChange={(e) => setNewSupply({ ...newSupply, unit: e.target.value })}
              />

              <Button type="button" onClick={addSupply}>
                <Plus className="size-4 mr-2" />
                Agregar
              </Button>
            </div>

            {supplies.map(s => (
              <div key={s.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <div className="flex items-center gap-2">
                  <Badge>{s.quantity} {s.unit}</Badge>
                  <span>{s.name}</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => removeSupply(s.id)}>
                  <X className="size-4" />
                </Button>
              </div>
            ))}
          </div>

          <Button type="submit" className="w-full">Registrar Reparación</Button>

        </form>
      </CardContent>
    </Card>
  );
}
