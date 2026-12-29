import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SubmissionService } from './submission.service';
import { RoleEnum } from '../user/enum/RoleEnum';

const owner = { uuid: '11111111-1111-4111-8111-111111111111', role: RoleEnum.USER };
const admin = { uuid: '22222222-2222-4222-8222-222222222222', role: RoleEnum.ADMIN };
const target = '33333333-3333-4333-8333-333333333333';

function fixture() {
  const qb: any = {};
  for (const key of ['leftJoinAndSelect', 'orderBy', 'andWhere', 'skip', 'take']) {
    qb[key] = jest.fn().mockReturnValue(qb);
  }
  qb.getCount = jest.fn().mockResolvedValue(0);
  qb.getMany = jest.fn().mockResolvedValue([]);
  const repo = {
    findOne: jest.fn().mockResolvedValue(null),
    find: jest.fn().mockResolvedValue([]),
    createQueryBuilder: jest.fn().mockReturnValue(qb),
  };
  const service = new SubmissionService(repo as any, {} as any, {} as any);
  function expectNoDatabaseAccess() {
    expect(repo.findOne).not.toHaveBeenCalled();
    expect(repo.find).not.toHaveBeenCalled();
    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
  }
  return { service, repo, qb, expectNoDatabaseAccess };
}

describe('Submission service viewer validation', () => {
  it.each([
    ['missing viewer', undefined],
    ['null viewer', null],
    ['missing user UUID', { role: RoleEnum.USER }],
    ['missing admin UUID', { role: RoleEnum.ADMIN }],
    ['empty UUID', { uuid: '', role: RoleEnum.USER }],
    ['non-UUID string', { uuid: 'not-a-uuid', role: RoleEnum.USER }],
    ['number UUID', { uuid: 12, role: RoleEnum.ADMIN }],
    ['missing role', { uuid: owner.uuid }],
    ['unrecognized role', { uuid: owner.uuid, role: 'SUPERADMIN' }],
  ])('rejects %s at every read boundary without querying', async (_label, viewer) => {
    const { service, expectNoDatabaseAccess } = fixture();
    const invalid = viewer as any;
    await expect(service.getSubmissionsByUuid(target, invalid)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.getSubmissionsByProblemUuid(target, invalid)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.getSubmissionsByUserUuid(owner.uuid, invalid)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.getSubmissionsPaginated({}, invalid)).rejects.toBeInstanceOf(ForbiddenException);
    expectNoDatabaseAccess();
  });

  it.each([undefined, null, '', 'invalid', 42])('rejects invalid explicit lookup IDs (%p) even for admins', async value => {
    const { service, expectNoDatabaseAccess } = fixture();
    await expect(service.getSubmissionsByUuid(value as any, admin)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.getSubmissionsByProblemUuid(value as any, admin)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.getSubmissionsByUserUuid(value as any, admin)).rejects.toBeInstanceOf(BadRequestException);
    expectNoDatabaseAccess();
  });

  it.each([null, '', 'invalid', 42])('rejects malformed explicit pagination user filter (%p)', async value => {
    const { service, expectNoDatabaseAccess } = fixture();
    await expect(service.getSubmissionsPaginated({ userId: value as any }, admin)).rejects.toBeInstanceOf(BadRequestException);
    expectNoDatabaseAccess();
  });

  it('keeps valid ordinary users restricted to their own rows', async () => {
    const { service, repo, qb } = fixture();
    await expect(service.getSubmissionsByUuid(target, owner)).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.findOne).toHaveBeenCalledWith({ where: { uuid: target, user: { uuid: owner.uuid } } });
    await service.getSubmissionsByProblemUuid(target, owner);
    expect(repo.find).toHaveBeenCalledWith({ where: { problem: { uuid: target }, user: { uuid: owner.uuid } }, order: { createdAt: 'DESC' } });
    await service.getSubmissionsByUserUuid(owner.uuid, owner);
    await service.getSubmissionsPaginated({}, owner);
    expect(qb.andWhere).toHaveBeenCalledWith('user.uuid = :requestingUserId', { requestingUserId: owner.uuid });
  });

  it('rejects a foreign user filter before a query builder is created', async () => {
    const { service, expectNoDatabaseAccess } = fixture();
    await expect(service.getSubmissionsByUserUuid(admin.uuid, owner)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.getSubmissionsPaginated({ userId: admin.uuid }, owner)).rejects.toBeInstanceOf(ForbiddenException);
    expectNoDatabaseAccess();
  });

  it('preserves explicit access for a valid administrator', async () => {
    const { service, repo, qb } = fixture();
    await expect(service.getSubmissionsByUuid(target, admin)).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.findOne).toHaveBeenCalledWith({ where: { uuid: target } });
    await service.getSubmissionsByProblemUuid(target, admin);
    expect(repo.find).toHaveBeenCalledWith({ where: { problem: { uuid: target } }, order: { createdAt: 'DESC' } });
    await service.getSubmissionsByUserUuid(owner.uuid, admin);
    await service.getSubmissionsPaginated({}, admin);
    expect(qb.andWhere).not.toHaveBeenCalled();
    await service.getSubmissionsPaginated({ userId: owner.uuid }, admin);
    expect(qb.andWhere).toHaveBeenCalledWith('user.uuid = :userId', { userId: owner.uuid });
  });
});
