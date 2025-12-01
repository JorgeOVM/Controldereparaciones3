import { jsPDF } from 'jspdf';
import { Repair, Owner } from '../types/repair';

export function exportRepairToPDF(repair: Repair, owner: Owner | null) {
  const doc = new jsPDF();
  doc.setFontSize(14);
  doc.text('Detalle de Reparación', 10, 10);
  let y = 20;
  doc.setFontSize(10);
  doc.text(`Vehículo: ${repair.vehicle.brand} ${repair.vehicle.model} (${repair.vehicle.year})`, 10, y); y += 6;
  doc.text(`Patente: ${repair.vehicle.plate}`, 10, y); y += 6;
  doc.text(`Propietario: ${owner ? owner.name : 'No disponible'}`, 10, y); y += 6;
  doc.text(`Teléfono: ${owner ? owner.phone : 'No disponible'}`, 10, y); y += 6;
  doc.text(`Técnico: ${repair.technician}`, 10, y); y += 6;
  doc.text(`Estado: ${repair.status}`, 10, y); y += 6;
  doc.text(`Ingreso: ${new Intl.DateTimeFormat('es-ES', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(repair.entryDate))}`, 10, y); y += 6;
  doc.text(`Salida: ${repair.exitDate ? new Intl.DateTimeFormat('es-ES', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(repair.exitDate)) : 'En proceso'}`, 10, y); y += 10;
  doc.text(`Problema: ${repair.problem || 'Sin problema registrado'}`, 10, y); y += 6;
  doc.text(`Solución: ${repair.solution || 'Sin solución registrada'}`, 10, y); y += 6;
  doc.text(`Notas: ${repair.notes || 'Sin notas'}`, 10, y); y += 10;
  doc.save(`reparacion_${repair.vehicle.plate}.pdf`);
}
