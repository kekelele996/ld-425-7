import { useState, useEffect, useMemo } from 'react';
import { Button, Card, Table, Modal, Form, Input, InputNumber, Select, Space, Typography, TableColumnsType } from 'antd';
import { StatusBadge } from '../components/common/StatusBadge';
import { VersionTag } from '../components/common/VersionTag';
import { StatCard } from '../components/common/StatCard';
import { useQuoteStore } from '../stores/quoteStore';
import { useDesignStore } from '../stores/designStore';
import { useProjectStore } from '../stores/projectStore';
import { formatBudget } from '../utils/formatBudget';
import { Quote, QuoteStatus, BudgetCategory, QuoteItemForm, CreateQuoteForm } from '../types';

const { Title } = Typography;

export function QuoteManage() {
  const { quotes, fetchQuotes, createQuote, updateQuote, submitQuote, confirmQuote, rejectQuote } = useQuoteStore();
  const { designs, fetchDesigns } = useDesignStore();
  const { projects, fetchProjects } = useProjectStore();

  const [detailVisible, setDetailVisible] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [rejectVisible, setRejectVisible] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState<Quote | null>(null);
  const [form] = Form.useForm();
  const [rejectForm] = Form.useForm();
  const [editingItems, setEditingItems] = useState<QuoteItemForm[]>([]);

  useEffect(() => {
    void fetchQuotes();
    void fetchDesigns();
    void fetchProjects();
  }, [fetchQuotes, fetchDesigns, fetchProjects]);

  const stats = useMemo(() => {
    const total = quotes.length;
    const pending = quotes.filter((q) => q.status === QuoteStatus.Pending).length;
    const confirmed = quotes.filter((q) => q.status === QuoteStatus.Confirmed).length;
    const totalAmount = quotes
      .filter((q) => q.status === QuoteStatus.Confirmed)
      .reduce((sum, q) => sum + Number(q.totalAmount), 0);
    return { total, pending, confirmed, totalAmount };
  }, [quotes]);

  const columns: TableColumnsType<Quote> = [
    { title: '报价编号', dataIndex: 'id', width: 120, render: (v: string) => v.slice(0, 8).toUpperCase() },
    { title: '项目名称', dataIndex: ['project', 'name'], width: 220 },
    { title: '设计阶段', dataIndex: ['designPhase', 'name'], width: 120 },
    { title: '版本', dataIndex: 'version', width: 80, render: (v: number) => <VersionTag version={v} /> },
    { title: '状态', dataIndex: 'status', width: 100, render: (v: QuoteStatus) => <StatusBadge status={v} /> },
    { title: '总金额', dataIndex: 'totalAmount', width: 140, render: (v: number) => formatBudget(Number(v)) },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 170,
      render: (v: Date) => new Date(v).toLocaleString('zh-CN')
    },
    {
      title: '操作',
      key: 'actions',
      width: 320,
      fixed: 'right',
      render: (_, record: Quote) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => handleViewDetail(record)}>
            查看
          </Button>
          {(record.status === QuoteStatus.Draft || record.status === QuoteStatus.Rejected) && (
            <Button type="link" size="small" onClick={() => handleEdit(record)}>
              编辑
            </Button>
          )}
          {(record.status === QuoteStatus.Draft || record.status === QuoteStatus.Rejected) && (
            <Button type="link" size="small" onClick={() => handleSubmit(record.id)}>
              提交
            </Button>
          )}
          {record.status === QuoteStatus.Pending && (
            <Button type="link" size="small" onClick={() => handleConfirm(record.id)}>
              确认
            </Button>
          )}
          {record.status === QuoteStatus.Pending && (
            <Button type="link" size="small" danger onClick={() => handleRejectOpen(record)}>
              驳回
            </Button>
          )}
        </Space>
      )
    }
  ];

  const handleViewDetail = (quote: Quote) => {
    setSelectedQuote(quote);
    setDetailVisible(true);
  };

  const handleEdit = (quote?: Quote) => {
    setSelectedQuote(quote || null);
    if (quote) {
      form.setFieldsValue({
        projectId: quote.projectId,
        designPhaseId: quote.designPhaseId,
        remark: quote.remark,
        designerId: quote.designerId
      });
      setEditingItems(
        quote.items.map((item) => ({
          id: item.id,
          category: item.category,
          name: item.name,
          description: item.description,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          sortOrder: item.sortOrder
        }))
      );
    } else {
      form.resetFields();
      form.setFieldsValue({ designerId: 'designer-001' });
      setEditingItems([]);
    }
    setEditVisible(true);
  };

  const handleSubmit = (id: string) => {
    Modal.confirm({
      title: '提交报价单',
      content: '确定要提交这份报价单吗？提交后将等待业主确认。',
      onOk: async () => {
        await submitQuote(id);
      }
    });
  };

  const handleConfirm = (id: string) => {
    Modal.confirm({
      title: '确认报价单',
      content: '确认后报价金额将自动转为合同金额并同步到预算，确定吗？',
      okType: 'primary',
      okText: '确认',
      onOk: async () => {
        await confirmQuote(id);
      }
    });
  };

  const handleRejectOpen = (quote: Quote) => {
    setSelectedQuote(quote);
    rejectForm.resetFields();
    setRejectVisible(true);
  };

  const handleReject = async () => {
    const values = await rejectForm.validateFields();
    if (selectedQuote) {
      await rejectQuote(selectedQuote.id, values.reason);
      setRejectVisible(false);
    }
  };

  const handleFormSubmit = async () => {
    const values = await form.validateFields();
    if (editingItems.length === 0) {
      Modal.error({ title: '请添加至少一项报价明细' });
      return;
    }
    const formData: CreateQuoteForm = {
      ...values,
      items: editingItems
    };
    if (selectedQuote) {
      await updateQuote(selectedQuote.id, formData);
    } else {
      await createQuote(formData);
    }
    setEditVisible(false);
  };

  const addItem = () => {
    const newItem: QuoteItemForm = {
      category: BudgetCategory.Material,
      name: '',
      quantity: 1,
      unitPrice: 0,
      sortOrder: editingItems.length
    };
    setEditingItems([...editingItems, newItem]);
  };

  const removeItem = (index: number) => {
    const newItems = [...editingItems];
    newItems.splice(index, 1);
    setEditingItems(newItems);
  };

  const updateItem = (index: number, field: keyof QuoteItemForm, value: any) => {
    const newItems = [...editingItems];
    (newItems[index] as any)[field] = value;
    setEditingItems(newItems);
  };

  const itemsTotal = editingItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

  const detailColumns: TableColumnsType = [
    { title: '类别', dataIndex: 'category', width: 100 },
    { title: '项目名称', dataIndex: 'name' },
    { title: '数量', dataIndex: 'quantity', width: 80 },
    { title: '单价', dataIndex: 'unitPrice', width: 120, render: (v: number) => formatBudget(Number(v)) },
    { title: '金额', dataIndex: 'amount', width: 140, render: (v: number) => formatBudget(Number(v)) }
  ];

  return (
    <div>
      <div className="page-header">
        <Title level={2}>报价管理</Title>
        <Button type="primary" onClick={() => handleEdit()}>
          新建报价单
        </Button>
      </div>

      <div className="grid section">
        <StatCard title="报价单总数" value={stats.total.toString()} />
        <StatCard title="待确认" value={stats.pending.toString()} />
        <StatCard title="已确认" value={stats.confirmed.toString()} />
        <StatCard title="已确认总金额" value={formatBudget(stats.totalAmount)} />
      </div>

      <Card className="section">
        <Table
          rowKey="id"
          dataSource={quotes}
          columns={columns}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1300 }}
        />
      </Card>

      <Modal
        title="报价单详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        width={800}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>
            关闭
          </Button>
        ]}
      >
        {selectedQuote && (
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div className="grid">
              <Card size="small" title="项目信息">
                <p>项目名称：{selectedQuote.project?.name || '-'}</p>
                <p>设计阶段：{selectedQuote.designPhase?.name || '-'}</p>
              </Card>
              <Card size="small" title="报价信息">
                <p>版本：v{selectedQuote.version}</p>
                <p>
                  状态：<StatusBadge status={selectedQuote.status} />
                </p>
              </Card>
            </div>

            <div>
              <p>
                总金额：
                <span style={{ fontSize: 20, fontWeight: 'bold', color: '#1890ff' }}>
                  {formatBudget(Number(selectedQuote.totalAmount))}
                </span>
              </p>
              {selectedQuote.ownerConfirmTime && (
                <p>确认时间：{new Date(selectedQuote.ownerConfirmTime).toLocaleString('zh-CN')}</p>
              )}
            </div>

            {selectedQuote.remark && (
              <div>
                <p style={{ color: '#666', marginBottom: 8 }}>备注</p>
                <p>{selectedQuote.remark}</p>
              </div>
            )}

            {selectedQuote.rejectReason && (
              <Card size="small" style={{ background: '#fff2f0', borderColor: '#ffccc7' }}>
                <p style={{ color: '#cf1322', fontWeight: 'bold', marginBottom: 4 }}>驳回原因</p>
                <p style={{ color: '#a8071a', marginBottom: 0 }}>{selectedQuote.rejectReason}</p>
              </Card>
            )}

            <div>
              <p style={{ color: '#666', marginBottom: 8 }}>报价明细</p>
              <Table
                size="small"
                rowKey="id"
                dataSource={selectedQuote.items}
                columns={detailColumns}
                pagination={false}
              />
            </div>
          </Space>
        )}
      </Modal>

      <Modal
        title={selectedQuote ? '编辑报价单' : '新建报价单'}
        open={editVisible}
        onCancel={() => setEditVisible(false)}
        onOk={handleFormSubmit}
        width={900}
        okText="保存"
      >
        <Form form={form} layout="vertical">
          <div className="grid">
            <Form.Item name="projectId" label="项目" rules={[{ required: true, message: '请选择项目' }]}>
              <Select placeholder="请选择项目">
                {projects.map((p) => (
                  <Select.Option key={p.id} value={p.id}>
                    {p.name}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item name="designPhaseId" label="设计阶段" rules={[{ required: true, message: '请选择设计阶段' }]}>
              <Select placeholder="请选择设计阶段">
                {designs.map((d) => (
                  <Select.Option key={d.id} value={d.id}>
                    {d.name}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item name="designerId" label="设计师ID" rules={[{ required: true, message: '请输入设计师ID' }]}>
              <Input placeholder="请输入设计师ID" />
            </Form.Item>
          </div>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={2} placeholder="请输入备注信息" />
          </Form.Item>

          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontWeight: 'bold' }}>报价明细</span>
              <Button type="dashed" onClick={addItem} size="small">
                + 添加明细
              </Button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {editingItems.map((item, index) => (
                <div
                  key={index}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '100px 1fr 100px 120px 120px 60px',
                    gap: 8,
                    padding: 8,
                    background: '#fafafa',
                    borderRadius: 4
                  }}
                >
                  <Select
                    value={item.category}
                    onChange={(v) => updateItem(index, 'category', v)}
                    size="small"
                  >
                    {Object.values(BudgetCategory).map((cat) => (
                      <Select.Option key={cat} value={cat}>
                        {cat}
                      </Select.Option>
                    ))}
                  </Select>
                  <Input
                    placeholder="项目名称"
                    value={item.name}
                    onChange={(e) => updateItem(index, 'name', e.target.value)}
                    size="small"
                  />
                  <InputNumber
                    placeholder="数量"
                    value={item.quantity}
                    onChange={(v) => updateItem(index, 'quantity', Number(v) || 0)}
                    size="small"
                    min={0}
                    style={{ width: '100%' }}
                  />
                  <InputNumber
                    placeholder="单价"
                    value={item.unitPrice}
                    onChange={(v) => updateItem(index, 'unitPrice', Number(v) || 0)}
                    size="small"
                    min={0}
                    style={{ width: '100%' }}
                  />
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                    {formatBudget(item.quantity * item.unitPrice)}
                  </div>
                  <Button
                    type="text"
                    danger
                    size="small"
                    onClick={() => removeItem(index)}
                  >
                    删除
                  </Button>
                </div>
              ))}
              {editingItems.length === 0 && (
                <div style={{ textAlign: 'center', padding: '32px 0', color: '#bfbfbf' }}>
                  暂无明细，点击上方按钮添加
                </div>
              )}
            </div>
            <div style={{ textAlign: 'right', marginTop: 12, fontSize: 18, fontWeight: 'bold', color: '#1890ff' }}>
              合计：{formatBudget(itemsTotal)}
            </div>
          </div>
        </Form>
      </Modal>

      <Modal
        title="驳回报价单"
        open={rejectVisible}
        onCancel={() => setRejectVisible(false)}
        onOk={handleReject}
        okText="驳回"
        okType="danger"
      >
        <Form form={rejectForm} layout="vertical">
          <Form.Item
            name="reason"
            label="驳回原因"
            rules={[{ required: true, message: '请输入驳回原因' }]}
          >
            <Input.TextArea rows={4} placeholder="请输入驳回原因" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
