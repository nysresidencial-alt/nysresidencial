'use client'

import React from 'react'
import { X, Download, Printer, Edit2 } from 'lucide-react'
import {
  WorkOrderPdfData,
  downloadWorkOrderPdf,
  printWorkOrderPdf,
  formatWorkOrderDate,
  formatWorkOrderMoney,
  formatLaborDetail,
  formatBankLine,
  resolveWorkOrderTasks,
} from '@/lib/work-order-pdf'

interface WorkOrderPreviewModalProps {
  order: WorkOrderPdfData
  onClose: () => void
  onEdit?: () => void
}

export function WorkOrderPreviewModal({ order, onClose, onEdit }: WorkOrderPreviewModalProps) {
  const unitLabelClean = (order.unitLabel || 'CASA').trim().replace(/:$/, '')
  const laborDetailStr = formatLaborDetail(order.laborDetail)
  const bankLine = formatBankLine(order.bankName, order.accountType)
  const tasks = resolveWorkOrderTasks(order)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
      <div className="bg-card border border-border rounded-2xl w-full max-w-4xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Barra superior de acciones */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border bg-muted/30">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Vista Previa — Orden de Trabajo N° {order.orderNumber}
            </h3>
            <p className="text-xs text-muted-foreground">
              Formato oficial listo para descargar en PDF o imprimir
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                Editar
              </button>
            )}
            <button
              type="button"
              onClick={() => printWorkOrderPdf(order)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir
            </button>
            <button
              type="button"
              onClick={() => downloadWorkOrderPdf(order)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Lienzo simulando hoja Carta blanca fiel a la foto */}
        <div className="flex-1 overflow-y-auto bg-zinc-200/80 dark:bg-zinc-900/90 p-4 sm:p-8 flex justify-center">
          <div className="bg-white text-black w-full max-w-[760px] shadow-xl p-6 sm:p-10 font-sans text-[13px] leading-snug">
            {/* Borde exterior grueso */}
            <div className="border-[2px] border-black uppercase">
              {/* 1. Encabezado */}
              <div className="border-b-[1.5px] border-black py-2 text-center font-bold text-[15px] tracking-wide">
                ORDEN DE TRABAJO N°: {order.orderNumber}
              </div>

              {/* 2. Metadatos de propiedad y fechas */}
              <div className="border-b-[1.5px] border-black px-3 py-2.5 space-y-1">
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-7 flex">
                    <span className="w-36 text-right pr-2 shrink-0">FECHA/INICIO:</span>
                    <span className="flex-1">{formatWorkOrderDate(order.startDate)}</span>
                  </div>
                  <div className="col-span-5 flex">
                    <span className="w-28 text-right pr-2 shrink-0">FECHA/ TERM.:</span>
                    <span className="flex-1">{formatWorkOrderDate(order.endDate)}</span>
                  </div>
                </div>

                <div className="flex">
                  <span className="w-36 text-right pr-2 shrink-0">PROPIETARIO:</span>
                  <span className="flex-1">{order.ownerName}</span>
                </div>

                <div className="flex">
                  <span className="w-36 text-right pr-2 shrink-0">PROPIEDAD:</span>
                  <span className="flex-1">{order.propertyName}</span>
                </div>

                <div className="flex">
                  <span className="w-36 text-right pr-2 shrink-0">{unitLabelClean}:</span>
                  <span className="flex-1">{order.unitNumber || ''}</span>
                </div>

                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-7 flex">
                    <span className="w-36 text-right pr-2 shrink-0">COMPRA O CARGO:</span>
                    <span className="flex-1">{order.billedTo || ''}</span>
                  </div>
                  <div className="col-span-5 flex">
                    <span className="w-20 text-right pr-2 shrink-0">RUT:</span>
                    <span className="flex-1">{order.billedToRut || ''}</span>
                  </div>
                </div>
              </div>

              {/* 3. Barra DESCRIPCION */}
              <div className="border-b-[1.5px] border-black px-6 py-1.5 font-bold">
                DESCRIPCION :
              </div>

              {/* 4. Cuerpo Descripción + Costos */}
              <div className="border-b-[1.5px] border-black px-2.5 py-2.5 min-h-[175px] flex flex-col justify-between">
                {tasks.length <= 1 ? (
                  <>
                    <div className="whitespace-pre-wrap">{tasks[0]?.description || order.description}</div>

                    <div className="mt-8 mb-2 pl-24 sm:pl-48 space-y-1">
                      <div className="flex items-baseline">
                        <span className="w-32 text-right pr-2.5 shrink-0">MATERIALES:</span>
                        <span>{formatWorkOrderMoney(order.materialsCost)}</span>
                      </div>
                      <div className="flex items-baseline flex-wrap">
                        <span className="w-32 text-right pr-2.5 shrink-0">MANO DE OBRA:</span>
                        <span>{formatWorkOrderMoney(order.laborCost)}</span>
                        {laborDetailStr && <span className="ml-4">{laborDetailStr}</span>}
                      </div>
                      <div className="flex items-baseline font-bold">
                        <span className="w-32 text-right pr-2.5 shrink-0">TOTAL:</span>
                        <span>{formatWorkOrderMoney(order.totalCost)}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    {tasks.map((task, idx) => {
                      const taskDetail = formatLaborDetail(task.laborDetail)
                      const taskSub =
                        task.subtotal !== undefined
                          ? task.subtotal
                          : task.materialsCost + task.laborCost
                      return (
                        <div
                          key={idx}
                          className={idx < tasks.length - 1 ? 'pb-2.5 border-b border-zinc-300' : ''}
                        >
                          <div className="whitespace-pre-wrap">
                            {idx + 1}. {task.description}
                          </div>
                          <div className="mt-2 pl-20 sm:pl-44 space-y-0.5 text-[12.5px]">
                            <div className="flex items-baseline">
                              <span className="w-32 text-right pr-2.5 shrink-0">MATERIALES:</span>
                              <span>{formatWorkOrderMoney(task.materialsCost)}</span>
                            </div>
                            <div className="flex items-baseline flex-wrap">
                              <span className="w-32 text-right pr-2.5 shrink-0">MANO DE OBRA:</span>
                              <span>{formatWorkOrderMoney(task.laborCost)}</span>
                              {taskDetail && <span className="ml-3">{taskDetail}</span>}
                            </div>
                            <div className="flex items-baseline font-bold">
                              <span className="w-32 text-right pr-2.5 shrink-0">SUBTOTAL:</span>
                              <span>{formatWorkOrderMoney(taskSub)}</span>
                            </div>
                          </div>
                        </div>
                      )
                    })}

                    <div className="pt-2 pl-20 sm:pl-44">
                      <div className="flex items-baseline font-bold text-[13.5px]">
                        <span className="w-32 text-right pr-2.5 shrink-0">TOTAL:</span>
                        <span>{formatWorkOrderMoney(order.totalCost)}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Trabajo realizado por */}
              <div className="border-b-[1.5px] border-black px-2.5 py-2.5 min-h-[76px] space-y-1.5">
                <div>TRABAJO REALIZADO POR: {order.providerName || ''}</div>
                <div>RUT: {order.providerRut || ''}</div>
              </div>

              {/* 6. Datos Bancarios */}
              <div className="border-b-[1.5px] border-black px-2.5 py-2.5 min-h-[115px] space-y-1.5">
                <div className="font-bold">DATOS BANCARIOS</div>
                <div>{bankLine || '\u00A0'}</div>
                <div>N° CUENTA:{order.accountNumber || ''}</div>
                <div>
                  CORREO:
                  <span className="normal-case lowercase">{order.providerEmail || ''}</span>
                </div>
              </div>

              {/* 7. Arrendatario */}
              <div className="border-b-[1.5px] border-black px-2.5 py-2.5 min-h-[54px]">
                ARRENDATARIO: {order.tenantName || ''}
              </div>

              {/* 8. Observaciones */}
              <div className="px-2.5 py-2.5 min-h-[78px] whitespace-pre-wrap">
                OBSERVACIONES:{order.observations ? ` ${order.observations}` : ''}
              </div>
            </div>

            {/* 9. Firmas al pie */}
            <div className="grid grid-cols-2 gap-8 pt-10 pb-4 text-center text-[13.5px]">
              <div className="flex flex-col items-center">
                <span>APROBADO</span>
                <div className="w-40 border-b border-black mt-12" />
              </div>
              <div className="flex flex-col items-center">
                <span>REVISADO</span>
                <div className="w-40 border-b border-black mt-12" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
