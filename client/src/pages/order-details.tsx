import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
// import { Separator } from "@/components/ui/separator";
import { 
  ArrowLeft, 
  MapPin, 
  Clock, 
  User, 
  Building, 
  Phone, 
  Mail,
  Calendar,
  Wrench,
  Users,
  FileText,
  ExternalLink,
  Search
} from "lucide-react";

interface OrderDetailsProps {
  params: {
    orderId: string;
  };
}

export default function OrderDetails({ params }: OrderDetailsProps) {
  const [, setLocation] = useLocation();
  const orderId = params.orderId;

  // Fetch order details with all related information
  const { data: orderData, isLoading, error } = useQuery({
    queryKey: ['/api/orders', orderId],
    queryFn: () => 
      fetch(`/api/orders/${orderId}`)
        .then(res => {
          if (!res.ok) throw new Error('Order not found');
          return res.json();
        }),
    enabled: !!orderId,
  });

  // Extract order for easier access
  const orderDetail = orderData?.order;

  // Fetch related Asana tasks with subdivision context
  const { data: asanaTasksData, isLoading: isLoadingAsanaTasks } = useQuery({
    queryKey: ['/api/asana/search-tasks', orderDetail?.address, orderData?.subdivision?.name],
    queryFn: () => {
      if (!orderDetail?.address) return { tasks: [] };
      
      const params = new URLSearchParams({ address: orderDetail.address });
      if (orderData?.subdivision?.name) {
        params.set('subdivisionName', orderData.subdivision.name);
      }
      
      return fetch(`/api/asana/search-tasks?${params}`)
        .then(res => res.json())
        .catch(() => ({ tasks: [] }));
    },
    enabled: !!orderDetail?.address,
  });

  // Fetch related RFMS orders at the same address
  const { data: relatedOrdersData, isLoading: isLoadingRelatedOrders } = useQuery({
    queryKey: ['/api/rfms/related-orders', orderId],
    queryFn: () => {
      return fetch(`/api/rfms/related-orders/${orderId}`)
        .then(res => res.json())
        .catch(() => ({ success: false, relatedOrders: [], error: 'Failed to fetch related orders' }));
    },
    enabled: !!orderId,
  });

  if (isLoading) {
    return (
      <div className="container mx-auto py-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-lg">Loading order details...</div>
        </div>
      </div>
    );
  }

  if (error || !orderData) {
    return (
      <div className="container mx-auto py-6">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-4">Order Not Found</h2>
          <p className="text-gray-600 mb-4">The order {orderId} could not be found.</p>
          <Button onClick={() => setLocation('/')} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const { order, subdivision, contacts, parsedOrder } = orderData;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'Not scheduled';
    const date = new Date(dateStr.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'));
    return date.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  const formatTime = (timeStr: string) => {
    if (!timeStr) return '';
    const time = timeStr.substring(0, 5); // HH:MM format
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const createGoogleMapsUrl = (address: string, city: string, state: string, zip: string) => {
    const fullAddress = `${address}, ${city}, ${state} ${zip}`;
    return `https://maps.google.com/maps?q=${encodeURIComponent(fullAddress)}`;
  };

  return (
    <div className="max-w-full mx-auto py-1 px-2">
      {/* Ultra Compact Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Button onClick={() => setLocation('/')} variant="outline" size="sm" className="px-2 py-1 h-6 text-xs">
            <ArrowLeft className="h-3 w-3 mr-1" />
            Back
          </Button>
          <div>
            <h1 className="text-sm font-bold text-gray-900">Order Details - {orderId}</h1>
          </div>
        </div>
        <Button asChild variant="outline" size="sm" className="px-2 py-1 h-6 text-xs">
          <a 
            href={`https://app.rfms.online/#/rfmsorder/${orderId}/order?isquote=false`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1"
          >
            <ExternalLink className="h-2 w-2" />
            RFMS
          </a>
        </Button>
      </div>

      {/* Three Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-2">
        
        {/* LEFT COLUMN - Basic Order Info */}
        <Card className="p-2">
          <CardHeader className="pb-1">
            <CardTitle className="flex items-center gap-2 text-sm">
              <FileText className="h-3 w-3" />
              Order Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            <div>
              <label className="text-xs font-medium text-gray-700">Job Name</label>
              <p className="text-xs text-gray-900">{order.jobName}</p>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700">Status</label>
              <Badge variant={order.jobStatus === 'IN PROGRESS' ? 'default' : 'secondary'} className="text-xs h-4">
                {order.jobStatus}
              </Badge>
            </div>
            {order.customerName && (
              <div>
                <label className="text-xs font-medium text-gray-700">Customer</label>
                <p className="text-xs text-gray-900">{order.customerName}</p>
              </div>
            )}
            <div>
              <label className="text-xs font-medium text-gray-700">Salesperson</label>
              <p className="text-xs text-gray-900">{order.salesperson}</p>
            </div>
            
            {/* Schedule in same column */}
            <div className="border-t pt-2 mt-2">
              <div className="flex items-center gap-1 mb-1">
                <Calendar className="h-3 w-3" />
                <label className="text-xs font-semibold text-gray-700">Schedule</label>
              </div>
              <div className="space-y-1">
                <div>
                  <label className="text-xs font-medium text-gray-700">Date</label>
                  <p className="text-xs text-gray-900">{formatDate(order.scheduledStart)}</p>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Time</label>
                  <div className="flex items-center gap-1">
                    <Clock className="h-2 w-2 text-gray-500" />
                    <p className="text-xs text-gray-900">
                      {formatTime(order.startTime)} - {formatTime(order.endTime)}
                    </p>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Primary Crew</label>
                  <p className="text-xs text-gray-900">{order.crewName}</p>
                </div>
                {order.secondaryCrewName && (
                  <div>
                    <label className="text-xs font-medium text-gray-700">Secondary Crew</label>
                    <p className="text-xs text-gray-900">{order.secondaryCrewName}</p>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* MIDDLE COLUMN - Location & Parsed Info */}
        <Card className="p-2">
          <CardHeader className="pb-1">
            <CardTitle className="flex items-center gap-2 text-sm">
              <MapPin className="h-3 w-3" />
              Location & Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            {/* Location */}
            <div>
              <label className="text-xs font-medium text-gray-700">Address</label>
              <a
                href={createGoogleMapsUrl(order.address, order.city, order.state, order.ZIP)}
                target="_blank"
                rel="noopener noreferrer"
                className="block hover:bg-gray-50 p-1 rounded transition-colors"
              >
                <div className="text-xs">
                  <p className="text-gray-900">{order.address?.trim()}</p>
                  <p className="text-gray-600">
                    {[order.city?.trim(), order.state?.trim(), order.ZIP?.trim()]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                  <p className="text-blue-600 text-xs">Click for maps</p>
                </div>
              </a>
            </div>
            
            {order.phone1 && order.phone1 !== '0000000000' && (
              <div>
                <label className="text-xs font-medium text-gray-700">Phone</label>
                <div className="flex items-center gap-1">
                  <Phone className="h-2 w-2 text-gray-500" />
                  <a href={`tel:${order.phone1}`} className="text-xs text-blue-600 hover:underline">
                    {order.phone1}
                  </a>
                </div>
              </div>
            )}

            {/* Parsed Information */}
            {parsedOrder && (
              <div className="border-t pt-2 mt-2">
                <div className="flex items-center gap-1 mb-1">
                  <Search className="h-3 w-3" />
                  <label className="text-xs font-semibold text-gray-700">Parsed Details</label>
                </div>
                <div className="space-y-1">
                  {parsedOrder.subdivision && (
                    <div>
                      <label className="text-xs font-medium text-gray-700">Subdivision</label>
                      <p className="text-xs text-gray-900">{parsedOrder.subdivision.name}</p>
                    </div>
                  )}
                  {parsedOrder.jobType && (
                    <div>
                      <label className="text-xs font-medium text-gray-700">Job Type</label>
                      <p className="text-xs text-gray-900">{parsedOrder.jobType.name}</p>
                    </div>
                  )}
                  {parsedOrder.lotNumber && (
                    <div>
                      <label className="text-xs font-medium text-gray-700">Lot Number</label>
                      <p className="text-xs text-gray-900">{parsedOrder.lotNumber}</p>
                    </div>
                  )}
                  {parsedOrder.confidence && (
                    <div>
                      <label className="text-xs font-medium text-gray-700">Confidence</label>
                      <Badge variant={parsedOrder.confidence > 0.8 ? 'default' : 'secondary'} className="text-xs h-4">
                        {Math.round(parsedOrder.confidence * 100)}%
                      </Badge>
                    </div>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* RIGHT COLUMN - Project Team */}
        <Card className="p-2">
          <CardHeader className="pb-1">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Users className="h-3 w-3" />
              Project Team
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {subdivision && (
              <div>
                <h3 className="text-xs font-semibold text-gray-900 mb-2">{subdivision.name}</h3>
                
                {/* Construction Managers - Ultra Compact */}
                <div className="mb-2">
                  <label className="text-xs font-medium text-gray-700 block mb-1">CMs</label>
                  <div className="space-y-1">
                    {[
                      { contact: contacts?.find((c: any) => c.id === subdivision.currentCm1Id), label: "Finish", color: "blue" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.currentCm2Id), label: "Frame", color: "blue" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.currentCm3Id), label: "CM3", color: "blue" }
                    ].map(({ contact, label, color }) => {
                      if (!contact) return null;
                      return (
                        <div key={label} className="flex items-center gap-1 p-1 bg-blue-50 rounded border">
                          <Badge variant="secondary" className="bg-blue-100 text-blue-800 text-xs h-4 px-1">
                            {label}
                          </Badge>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-gray-900 truncate">{contact.name}</p>
                            {contact.phone && (
                              <a href={`tel:${contact.phone}`} className="text-xs text-blue-600 hover:underline">
                                {contact.phone}
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                
                {/* Trades - Ultra Compact */}
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">Trades</label>
                  <div className="space-y-1">
                    {[
                      { contact: contacts?.find((c: any) => c.id === subdivision.concreteContactId), label: "Concrete" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.framingContactId), label: "Frame" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.drywallContactId), label: "Drywall" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.plumbingContactId), label: "Plumb" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.hvacContactId), label: "HVAC" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.prewalkTechnicianId), label: "Prewalk" }
                    ].map(({ contact, label }) => {
                      if (!contact) return null;
                      return (
                        <div key={label} className="flex items-center gap-1 p-1 bg-green-50 rounded border">
                          <Badge variant="secondary" className="bg-green-100 text-green-800 text-xs h-4 px-1">
                            {label}
                          </Badge>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-gray-900 truncate">{contact.name}</p>
                            {contact.phone && (
                              <a href={`tel:${contact.phone}`} className="text-xs text-blue-600 hover:underline">
                                {contact.phone}
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Asana Tasks Section - Full Width */}
        <Card className="mt-3 w-full">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Search className="h-4 w-4" />
              Related Asana Tasks
              {asanaTasksData?.subdivisionContext && (
                <Badge variant="outline" className="text-xs">
                  {asanaTasksData.subdivisionContext}
                </Badge>
              )}
              {isLoadingAsanaTasks && (
                <div className="text-xs text-gray-500 ml-2">Searching...</div>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {isLoadingAsanaTasks ? (
              <div className="text-sm text-gray-500 py-4">Loading Asana tasks...</div>
            ) : asanaTasksData?.tasks?.length > 0 ? (
              <div className="space-y-2">
                {asanaTasksData.tasks.map((task: any) => (
                  <div key={task.gid} className="border rounded p-3 bg-gray-50 hover:bg-gray-100 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-medium text-sm text-gray-900 truncate">{task.name}</h4>
                          {task.completed && (
                            <Badge variant="secondary" className="bg-green-100 text-green-800 text-xs">
                              Completed
                            </Badge>
                          )}
                          {task.due_on && (
                            <Badge variant="outline" className="text-xs">
                              Due: {new Date(task.due_on).toLocaleDateString()}
                            </Badge>
                          )}
                        </div>
                        {task.notes && (
                          <p className="text-xs text-gray-600 line-clamp-2">{task.notes}</p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                          {task.assignee?.name && (
                            <div className="flex items-center gap-1">
                              <User className="h-3 w-3" />
                              {task.assignee.name}
                            </div>
                          )}
                          {task.projects?.[0]?.name && (
                            <div className="flex items-center gap-1">
                              <FileText className="h-3 w-3" />
                              {task.projects[0].name}
                            </div>
                          )}
                        </div>
                      </div>
                      {task.permalink_url && (
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => window.open(task.permalink_url, '_blank')}
                          className="text-xs px-2 py-1 h-6"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : asanaTasksData?.error ? (
              <div className="text-sm text-amber-600 py-4 bg-amber-50 rounded border border-amber-200 px-3">
                {asanaTasksData.error === 'Asana API not configured' ? (
                  <>
                    <span className="font-medium">Asana API not configured</span> - 
                    Configure your Asana API access in the Configuration tab to search for related tasks.
                  </>
                ) : (
                  <>
                    <span className="font-medium">Search failed:</span> {asanaTasksData.error}
                  </>
                )}
              </div>
            ) : (
              <div className="text-sm text-gray-500 py-4">
                No Asana tasks found for address: {orderDetail?.address}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Related RFMS Orders Section - Full Width */}
        <Card className="mt-3 w-full">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <FileText className="h-4 w-4" />
              Related Orders
              {relatedOrdersData?.searchAddress && (
                <Badge variant="outline" className="text-xs">
                  {relatedOrdersData.searchAddress}
                </Badge>
              )}
              {relatedOrdersData?.scheduleProJobsCount > 0 && (
                <Badge variant="default" className="text-xs bg-green-100 text-green-800">
                  {relatedOrdersData.scheduleProJobsCount} scheduled job{relatedOrdersData.scheduleProJobsCount !== 1 ? 's' : ''}
                </Badge>
              )}
              {isLoadingRelatedOrders && (
                <div className="text-xs text-gray-500 ml-2">Searching...</div>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {isLoadingRelatedOrders ? (
              <div className="text-sm text-gray-500 py-4">Loading related orders...</div>
            ) : relatedOrdersData?.success && relatedOrdersData.relatedOrders?.length > 0 ? (
              <div className="space-y-2">
                {relatedOrdersData.relatedOrders.map((order: any) => (
                  <div key={order.documentNumber || order.databaseId} className="border rounded p-3 bg-gray-50 hover:bg-gray-100 transition-colors">
                    {/* Order Header */}
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-medium text-sm text-gray-900 truncate">
                            {order.documentNumber || `Order ${order.databaseId}`}
                          </h4>
                          <Badge variant="outline" className="text-xs">
                            {order.status}
                          </Badge>
                          {order.grandTotal && (
                            <Badge variant="secondary" className="text-xs">
                              ${order.grandTotal}
                            </Badge>
                          )}
                          {order.scheduleProJobs?.length > 0 && (
                            <Badge variant="default" className="text-xs bg-blue-100 text-blue-800">
                              {order.scheduleProJobs.length} job{order.scheduleProJobs.length !== 1 ? 's' : ''}
                            </Badge>
                          )}
                        </div>
                        {order.description && (
                          <p className="text-xs text-gray-600 line-clamp-2">{order.description}</p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                          {order.customerFirst && order.customerLast && (
                            <div className="flex items-center gap-1">
                              <User className="h-3 w-3" />
                              {order.customerFirst} {order.customerLast}
                            </div>
                          )}
                          {order.createdDate && (
                            <div className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {new Date(order.createdDate).toLocaleDateString()}
                            </div>
                          )}
                          {order.salesperson1 && (
                            <div className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {order.salesperson1}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => setLocation(`/order-details/${order.documentNumber || order.databaseId}`)}
                          className="text-xs px-2 py-1 h-6"
                        >
                          View
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => window.open(`https://app.rfms.online/#/rfmsorder/${order.documentNumber || order.databaseId}/order?isquote=false`, '_blank')}
                          className="text-xs px-2 py-1 h-6"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>

                    {/* Schedule Pro Jobs Subsection */}
                    {order.scheduleProJobs && order.scheduleProJobs.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-gray-200 bg-white rounded p-2">
                        <div className="flex items-center gap-2 mb-2">
                          <Clock className="h-3 w-3 text-blue-600" />
                          <span className="text-xs font-medium text-gray-700">Scheduled Jobs ({order.scheduleProJobs.length})</span>
                        </div>
                        <div className="space-y-2">
                          {order.scheduleProJobs
                            .sort((a: any, b: any) => {
                              const dateA = new Date(a.scheduledStart || '1900-01-01');
                              const dateB = new Date(b.scheduledStart || '1900-01-01');
                              return dateB.getTime() - dateA.getTime(); // Most recent first
                            })
                            .map((job: any, jobIndex: number) => (
                              <div key={job.id || jobIndex} className="flex items-start justify-between gap-2 p-2 bg-gray-50 rounded text-xs">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <div className="flex items-center gap-1">
                                      <Calendar className="h-3 w-3 text-blue-500" />
                                      <span className="font-medium text-gray-900">
                                        {job.scheduledStart ? 
                                          new Date(
                                            job.scheduledStart.length === 8 ? 
                                              `${job.scheduledStart.slice(0,4)}-${job.scheduledStart.slice(4,6)}-${job.scheduledStart.slice(6,8)}` : 
                                              job.scheduledStart
                                          ).toLocaleDateString('en-US', { 
                                            month: 'short', 
                                            day: 'numeric',
                                            year: 'numeric'
                                          }) : 
                                          'No date'
                                        }
                                      </span>
                                    </div>
                                    {job.jobStatus && (
                                      <Badge 
                                        variant={job.jobStatus?.toLowerCase() === 'completed' ? 'default' : 'secondary'} 
                                        className="text-xs"
                                      >
                                        {job.jobStatus}
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="text-gray-700 font-medium mb-1">
                                    {job.jobName || 'Installation Job'}
                                  </div>
                                  <div className="flex items-center gap-3 text-gray-500">
                                    {job.crewName && (
                                      <div className="flex items-center gap-1">
                                        <Users className="h-3 w-3" />
                                        <span>{job.crewName}</span>
                                      </div>
                                    )}
                                    {job.address && (
                                      <div className="flex items-center gap-1">
                                        <MapPin className="h-3 w-3" />
                                        <span className="truncate">{job.address}</span>
                                      </div>
                                    )}
                                    {job.startTime && job.endTime && (
                                      <div className="flex items-center gap-1">
                                        <Clock className="h-3 w-3" />
                                        <span>{job.startTime?.slice(0,5)} - {job.endTime?.slice(0,5)}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <Button 
                                  size="sm" 
                                  variant="ghost"
                                  onClick={() => setLocation(`/order-details/${order.documentNumber || order.databaseId}`)}
                                  className="text-xs px-1 py-1 h-5 text-blue-600 hover:bg-blue-50"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                </Button>
                              </div>
                            ))
                          }
                        </div>
                      </div>
                    )}

                    {/* No Schedule Pro Jobs Message */}
                    {(!order.scheduleProJobs || order.scheduleProJobs.length === 0) && (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <div className="text-xs text-gray-500 italic">No scheduled jobs found</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : relatedOrdersData?.error ? (
              <div className="text-sm text-amber-600 py-4 bg-amber-50 rounded border border-amber-200 px-3">
                <span className="font-medium">Search failed:</span> {relatedOrdersData.error}
              </div>
            ) : (
              <div className="text-sm text-gray-500 py-4">
                No related orders found at this address.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}